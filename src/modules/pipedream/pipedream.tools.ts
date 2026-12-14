// AI SDK tool definitions that let a chat agent use the customer's connected apps (Notion first) through Pipedream.

import { tool } from 'ai'
import { z } from 'zod'
import { safely } from '../../shared/utils/safely.js'
import { createConnectLink, listAppTools, runAppTool } from './pipedream.service.js'
import type { PipedreamUserGetter } from './pipedream.types.js'

/** App slug field shared by all three tools. */
const appField = z.string().describe('App slug, e.g. "notion".')

/**
 * Builds the app tools for a chat agent.
 * The getter is called on every tool call, so one tool set serves every chat.
 * @param getUserId - Returns the Clerk user whose connected apps to use.
 * @returns Tools to spread into the agent's tool set.
 */
export const createPipedreamTools = (getUserId: PipedreamUserGetter) => ({
  connectApp: tool({
    description:
      "Check whether the customer has connected one of their apps (for example Notion). Returns connected: true, or connected: false with a link the customer must open. Call it FIRST whenever a request needs an app.",
    inputSchema: z.object({ app: appField }),
    execute: ({ app }) => safely(() => createConnectLink(getUserId(), app), 'Could not create a connect link.')
  }),

  listAppTools: tool({
    description:
      "List what you can do in one of the customer's apps: tool names, descriptions and exact input schemas. Call this before runAppTool so you never guess a name.",
    inputSchema: z.object({ app: appField }),
    execute: ({ app }) => safely(() => listAppTools(getUserId(), app), 'Could not list the app tools.')
  }),

  runAppTool: tool({
    description:
      "Run one tool from listAppTools in the customer's own app, for example create a Notion page. Use the exact tool name and input names from the list.",
    inputSchema: z.object({
      app: appField,
      toolName: z.string().describe('Tool name exactly as returned by listAppTools.'),
      args: z.record(z.string(), z.unknown()).optional().describe("Inputs matching the tool's schema.")
    }),
    execute: (input) => safely(() => runAppTool(getUserId(), input), 'The app tool failed.')
  })
})
