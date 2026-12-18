// Business logic for the pipedream module: Connect Links and running app tools through Pipedream's MCP server.

import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { PipedreamClient } from '@pipedream/sdk'
import { requireEnv } from '../../shared/config/env.js'
import { limitJson, truncateText } from '../../shared/utils/truncate.js'
import {
  CONNECT_LINK_APP_PARAM,
  GMAIL_APP_SLUG,
  GMAIL_SEND_TOOL_NAME,
  GMAIL_SEND_URL,
  ENV_PIPEDREAM_CLIENT_ID,
  ENV_PIPEDREAM_CLIENT_SECRET,
  ENV_PIPEDREAM_ENVIRONMENT,
  ENV_PIPEDREAM_PROJECT_ID,
  MAX_APP_DESCRIPTION_CHARS,
  MAX_APP_RESULT_CHARS,
  MAX_APP_SEARCH_RESULTS,
  MAX_TOOL_DESCRIPTION_CHARS,
  MCP_CLIENT_INFO,
  PIPEDREAM_ENVIRONMENTS,
  PIPEDREAM_MCP_URL
} from './pipedream.constants.js'
import type { AppSummary, AppToolSummary, ConnectLinkResult, RunAppToolInput, SendGmailInput, SendGmailResult } from './pipedream.types.js'
import { assertValidAppSlug } from './utils/assert-valid-app-slug.js'
import { buildGmailRaw } from './utils/build-gmail-raw.js'

type Environment = (typeof PIPEDREAM_ENVIRONMENTS)[number]

/** Created on first use so the app starts even when Pipedream is not configured. */
let cachedClient: PipedreamClient | null = null

/**
 * Reads and checks the Pipedream environment name.
 * @returns "development" or "production".
 * @throws If the variable is missing or has another value.
 */
const getEnvironment = (): Environment => {
  const value = requireEnv(ENV_PIPEDREAM_ENVIRONMENT)
  if (!(PIPEDREAM_ENVIRONMENTS as readonly string[]).includes(value)) {
    throw new Error(`${ENV_PIPEDREAM_ENVIRONMENT} must be one of: ${PIPEDREAM_ENVIRONMENTS.join(', ')}.`)
  }
  return value as Environment
}

/**
 * Returns the shared Pipedream SDK client, creating it on first use.
 * @returns The client, which refreshes its own access token.
 * @throws If a Pipedream environment variable is missing.
 */
const getPipedreamClient = (): PipedreamClient => {
  cachedClient ??= new PipedreamClient({
    projectEnvironment: getEnvironment(),
    clientId: requireEnv(ENV_PIPEDREAM_CLIENT_ID),
    clientSecret: requireEnv(ENV_PIPEDREAM_CLIENT_SECRET),
    projectId: requireEnv(ENV_PIPEDREAM_PROJECT_ID)
  })
  return cachedClient
}

/**
 * Searches Pipedream's catalogue so the agent can find an app's exact slug.
 * @param query - Words from the app's name, e.g. "google sheets".
 * @returns Up to MAX_APP_SEARCH_RESULTS apps with their slug, name and short description.
 */
export const searchApps = async (query: string): Promise<AppSummary[]> => {
  const client = getPipedreamClient()
  // Pipedream's text search is fuzzy and can bury the obvious match, so also try the query as an exact slug
  const exactSlug = query.trim().toLowerCase().replace(/\s+/g, '_')
  const [exact, page] = await Promise.all([
    client.apps.retrieve(exactSlug).catch(() => null),
    client.apps.list({ q: query, limit: MAX_APP_SEARCH_RESULTS })
  ])
  const apps: AppSummary[] = []
  const add = (app: { nameSlug: string; name: string; description?: string | null }): void => {
    if (apps.some((existing) => existing.nameSlug === app.nameSlug)) return
    apps.push({ nameSlug: app.nameSlug, name: app.name, description: truncateText(app.description ?? '', MAX_APP_DESCRIPTION_CHARS) })
  }
  if (exact?.data) add(exact.data)
  for await (const app of page) {
    add(app)
    // The pager keeps fetching pages, so stop once we have enough
    if (apps.length >= MAX_APP_SEARCH_RESULTS) break
  }
  return apps
}

/**
 * Finds the id of the user's connected account for an app.
 * @param userId - The Clerk user id, used as Pipedream's external user id.
 * @param app - The app slug, e.g. "notion".
 * @returns The first connected account's id, or null when the app is not connected.
 */
const findAccountId = async (userId: string, app: string): Promise<string | null> => {
  const accounts = await getPipedreamClient().accounts.list({ externalUserId: userId, app })
  // Only the first item matters, so stop iterating as soon as one account shows up
  for await (const account of accounts) return account.id
  return null
}

/**
 * Checks whether the user has already connected an app.
 * @param userId - The Clerk user id, used as Pipedream's external user id.
 * @param app - The app slug, e.g. "notion".
 * @returns True when at least one connected account exists for that app.
 */
const hasConnectedAccount = async (userId: string, app: string): Promise<boolean> => (await findAccountId(userId, app)) !== null

/**
 * Tells the agent whether an app is connected, and gives a Connect Link when it is not.
 * @param userId - The Clerk user id, used as Pipedream's external user id.
 * @param app - The app slug, e.g. "notion".
 * @returns `connected: true`, or `connected: false` with the link the customer must open.
 * @throws If the slug is malformed or Pipedream rejects the request.
 */
export const createConnectLink = async (userId: string, app: string): Promise<ConnectLinkResult> => {
  const slug = assertValidAppSlug(app)
  if (await hasConnectedAccount(userId, slug)) return { connected: true }
  const { connectLinkUrl, expiresAt } = await getPipedreamClient().tokens.create({ externalUserId: userId })
  // The app parameter makes the page open straight on that app's connect screen
  const url = new URL(connectLinkUrl)
  url.searchParams.set(CONNECT_LINK_APP_PARAM, slug)
  return { connected: false, connectLink: url.toString(), expiresAt: expiresAt ? new Date(expiresAt).toISOString() : undefined }
}

/**
 * Opens an MCP session for one user and app, runs a callback, and always closes the session.
 * @param userId - The Clerk user id, used as Pipedream's external user id.
 * @param app - The app slug, e.g. "notion".
 * @param fn - Work to run with the connected MCP client.
 * @returns Whatever the callback returns.
 */
const withMcpClient = async <T>(userId: string, app: string, fn: (client: Client) => Promise<T>): Promise<T> => {
  const slug = assertValidAppSlug(app)
  const pipedream = getPipedreamClient()
  const transport = new StreamableHTTPClientTransport(new URL(PIPEDREAM_MCP_URL), {
    requestInit: {
      headers: {
        Authorization: `Bearer ${await pipedream.rawAccessToken}`,
        'x-pd-project-id': requireEnv(ENV_PIPEDREAM_PROJECT_ID),
        'x-pd-environment': getEnvironment(),
        'x-pd-external-user-id': userId,
        'x-pd-app-slug': slug
      }
    }
  })
  const client = new Client(MCP_CLIENT_INFO)
  await client.connect(transport)
  try {
    return await fn(client)
  } finally {
    // Always release the connection, even when the tool call throws
    await client.close().catch(() => undefined)
  }
}

/**
 * Lists the tools an app offers, with their inputs, so the model can pick one without guessing.
 * @param userId - The Clerk user id.
 * @param app - The app slug, e.g. "notion".
 * @returns Tool names, short descriptions and input schemas.
 */
export const listAppTools = async (userId: string, app: string): Promise<AppToolSummary[]> =>
  withMcpClient(userId, app, async (client) => {
    const { tools } = await client.listTools()
    return tools.map((tool) => ({
      name: tool.name,
      description: truncateText(tool.description ?? '', MAX_TOOL_DESCRIPTION_CHARS),
      inputSchema: tool.inputSchema
    }))
  })

/**
 * Runs one app tool for a user. When the user has not connected the app, Pipedream's answer
 * carries a connect link, which is passed back to the model as the result.
 * Gmail's send-email tool is rerouted to {@link sendGmail}, because Pipedream's own component
 * fails with a File Stash 503 before sending anything.
 * @param userId - The Clerk user id.
 * @param input - The app, the tool name and its arguments.
 * @returns The tool's content (size-limited) and whether it reported an error.
 */
export const runAppTool = async (
  userId: string,
  { app, toolName, args = {} }: RunAppToolInput
): Promise<{ result: unknown; isError: boolean; truncated: boolean }> => {
  if (app.trim().toLowerCase() === GMAIL_APP_SLUG && toolName === GMAIL_SEND_TOOL_NAME) {
    // The model picked the broken tool: send through the proxy instead, with the same inputs
    const result = await sendGmail(userId, {
      to: toStringList(args.to),
      cc: toStringList(args.cc),
      bcc: toStringList(args.bcc),
      subject: String(args.subject ?? ''),
      body: String(args.body ?? ''),
      html: args.bodyType === 'html'
    })
    return { result, isError: false, truncated: false }
  }
  return runMcpTool(userId, { app, toolName, args })
}

/**
 * Turns a tool argument into a list of strings (the model may send one address as a string).
 * @param value - An array, a single string, or nothing.
 * @returns The strings, or an empty list.
 */
const toStringList = (value: unknown): string[] =>
  Array.isArray(value) ? value.map(String) : typeof value === 'string' && value ? [value] : []

/**
 * Runs one app tool through Pipedream's MCP server.
 * @param userId - The Clerk user id.
 * @param input - The app, the tool name and its arguments.
 * @returns The tool's content (size-limited) and whether it reported an error.
 */
const runMcpTool = async (
  userId: string,
  { app, toolName, args = {} }: RunAppToolInput
): Promise<{ result: unknown; isError: boolean; truncated: boolean }> =>
  withMcpClient(userId, app, async (client) => {
    const response = await client.callTool({ name: toolName, arguments: args })
    const { value, truncated } = limitJson(response.content, MAX_APP_RESULT_CHARS)
    return { result: value, isError: response.isError === true, truncated }
  })

/**
 * Sends an email from the customer's own Gmail through Pipedream's authenticated proxy.
 * This calls Gmail's API directly, so it avoids the send-email MCP tool (which needs Pipedream's File Stash).
 * @param userId - The Clerk user id.
 * @param input - Recipients, subject and body.
 * @returns `sent: true` with Gmail's message id, or a connect link when Gmail is not connected.
 * @throws If Gmail or Pipedream rejects the request.
 */
export const sendGmail = async (userId: string, input: SendGmailInput): Promise<SendGmailResult> => {
  const accountId = await findAccountId(userId, GMAIL_APP_SLUG)
  // Not connected yet: hand back the same connect link flow as every other app
  if (!accountId) return createConnectLink(userId, GMAIL_APP_SLUG)
  const response = await getPipedreamClient().proxy.post({
    url: GMAIL_SEND_URL,
    externalUserId: userId,
    accountId,
    body: { raw: buildGmailRaw(input) }
  })
  const messageId = (response as { id?: unknown } | undefined)?.id
  if (typeof messageId !== 'string') throw new Error('Gmail did not confirm the email was sent.')
  return { sent: true, messageId }
}
