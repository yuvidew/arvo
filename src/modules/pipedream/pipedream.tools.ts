// AI SDK tool definitions that let a chat agent use the customer's connected apps (Notion first) through Pipedream.

import { tool } from 'ai'
import { z } from 'zod'
import { MAX_EMAIL_RECIPIENTS, MAX_EMAIL_SUBJECT_CHARS } from './pipedream.constants.js'
import { createConnectLink, listAppTools, runAppTool, searchApps, sendGmail } from './pipedream.service.js'
import type { PipedreamUserGetter } from './pipedream.types.js'
import { explainPipedreamError } from './utils/explain-pipedream-error.js'
import { logPipedreamFailure } from './utils/log-pipedream-failure.js'

/**
 * Runs a service call and turns a failure into `{ error }` carrying Pipedream's real reason.
 * @param label - Tool name, used in the failure log.
 * @param fn - The async work to run.
 * @param fallbackMessage - Message used when the thrown value is not an Error.
 * @returns The work's result, or `{ error }` when it throws.
 */
const run = async <T>(label: string, fn: () => Promise<T>, fallbackMessage: string): Promise<T | { error: string }> => {
  try {
    return await fn()
  } catch (err) {
    // Log the config the deployment sees, so a wrong env var shows up in Trigger.dev logs
    logPipedreamFailure(label, err)
    return { error: explainPipedreamError(err, fallbackMessage) }
  }
}

/** App slug field shared by the app tools. */
const appField = z.string().describe('App slug from searchApps, e.g. "notion" or "google_sheets".')

/**
 * Builds the app tools for a chat agent.
 * The getter is called on every tool call, so one tool set serves every chat.
 * @param getUserId - Returns the Clerk user whose connected apps to use.
 * @returns Tools to spread into the agent's tool set.
 */
export const createPipedreamTools = (getUserId: PipedreamUserGetter) => ({
  searchApps: tool({
    description:
      'Search the 3,000+ apps available (Notion, Gmail, Slack, GitHub, Google Sheets and more) by name. Returns each app\'s exact slug, which every other app tool needs. Call it whenever you are not sure of a slug.',
    inputSchema: z.object({ query: z.string().min(1).describe('Words from the app name, e.g. "google sheets".') }),
    execute: ({ query }) => run('searchApps', () => searchApps(query), 'Could not search the apps.')
  }),

  connectApp: tool({
    description:
      "Check whether the customer has connected one of their apps (for example Notion). Returns connected: true, or connected: false with a link the customer must open. Call it FIRST whenever a request needs an app.",
    inputSchema: z.object({ app: appField }),
    execute: ({ app }) => run('connectApp', () => createConnectLink(getUserId(), app), 'Could not create a connect link.')
  }),

  listAppTools: tool({
    description:
      "List what you can do in one of the customer's apps: tool names, descriptions and exact input schemas. Call this before runAppTool so you never guess a name.",
    inputSchema: z.object({ app: appField }),
    execute: ({ app }) => run('listAppTools', () => listAppTools(getUserId(), app), 'Could not list the app tools.')
  }),

  runAppTool: tool({
    description:
      "Run one tool from listAppTools in the customer's own app, for example create a Notion page. Use the exact tool name and input names from the list.",
    inputSchema: z.object({
      app: appField,
      toolName: z.string().describe('Tool name exactly as returned by listAppTools.'),
      args: z.record(z.string(), z.unknown()).optional().describe("Inputs matching the tool's schema.")
    }),
    execute: (input) => run('runAppTool', () => runAppTool(getUserId(), input), 'The app tool failed.')
  }),

  sendGmail: tool({
    description:
      "Send an email from the customer's own Gmail. Use this for every 'email this to...' request instead of runAppTool with a Gmail tool. Put the real content in the body. If Gmail is not connected it returns connected: false with a link, like connectApp.",
    inputSchema: z.object({
      to: z.array(z.string().email()).min(1).max(MAX_EMAIL_RECIPIENTS).describe('Recipient addresses the customer gave you.'),
      cc: z.array(z.string().email()).max(MAX_EMAIL_RECIPIENTS).optional(),
      bcc: z.array(z.string().email()).max(MAX_EMAIL_RECIPIENTS).optional(),
      subject: z.string().min(1).max(MAX_EMAIL_SUBJECT_CHARS),
      body: z.string().min(1).describe('Plain text by default, or HTML when html is true.'),
      html: z.boolean().optional().describe('True only when body is HTML.')
    }),
    execute: (input) => run('sendGmail', () => sendGmail(getUserId(), input), 'Could not send the email.')
  })
})
