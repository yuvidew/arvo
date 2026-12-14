// Constants for the pipedream module: MCP endpoint, env var names, allowed apps and the agent instructions.

/** Pipedream's remote MCP server, which exposes every app action as a tool. */
export const PIPEDREAM_MCP_URL = 'https://remote.mcp.pipedream.net/v3'

/** Name and version this app reports to the MCP server. */
export const MCP_CLIENT_INFO = { name: 'arvo', version: '1.0.0' } as const

/** Environment variable names read by the module. */
export const ENV_PIPEDREAM_CLIENT_ID = 'PIPEDREAM_CLIENT_ID'
export const ENV_PIPEDREAM_CLIENT_SECRET = 'PIPEDREAM_CLIENT_SECRET'
export const ENV_PIPEDREAM_PROJECT_ID = 'PIPEDREAM_PROJECT_ID'
export const ENV_PIPEDREAM_ENVIRONMENT = 'PIPEDREAM_ENVIRONMENT'

/** Environments a Pipedream project can run in. */
export const PIPEDREAM_ENVIRONMENTS = ['development', 'production'] as const

/**
 * App slugs the agent may use through Pipedream. Add a slug here to give the agent a new app;
 * the full slug list is at https://pipedream.com/apps.
 */
export const ALLOWED_APPS = ['notion'] as const

/** Most characters of an app tool's result handed back to the model. */
export const MAX_APP_RESULT_CHARS = 12_000

/** Most characters of one tool description handed back to the model when listing tools. */
export const MAX_TOOL_DESCRIPTION_CHARS = 1200

/** Query-string flag Pipedream needs on a Connect Link, plus the app parameter name. */
export const CONNECT_LINK_APP_PARAM = 'app'

/**
 * Instructions that teach the chat agent how to use apps through Pipedream.
 * Written for the model, not for customers.
 */
export const PIPEDREAM_INSTRUCTIONS = `
## App tools (Notion and other connected apps)

You can act inside the customer's own apps, such as saving a page to Notion, with connectApp, listAppTools and runAppTool. When they ask to save something to Notion, do it with these tools: never say you cannot, and never tell them to import a file.
Follow this order every time:
1. Call connectApp for the app FIRST, before writing anything.
2. If it returns connected: false, reply with ONLY a short message and the exact connectLink: ask them to open it, allow the Notion page you should use, and reply "done". Do not write the content yet. Stop and wait.
3. When the customer says "done", call connectApp again. If it says connected: true, continue. If it still says connected: false, send the new link once more.
4. Call listAppTools to see the real tool names and inputs. Never guess a tool name or an input name.
5. Write the FULL content the customer asked for first, as Markdown (headings, bullets, "- [ ]" checkboxes). Then create the page with runAppTool: pass the parent (the Notion page link they gave, as given), a title, and the whole Markdown in the "content" input. Never create a page with only a title: an empty page is a failure.
6. Verify before you reply: call notion-retrieve-block on the new page id with retrieveMarkdown true, and check the body is there. If the page is empty, add the content with notion-append-block (pageId plus the Markdown "content"), then check again.
7. Reply with a one- or two-line summary and the new page's link. Never invent a link, and never say it was saved unless step 6 showed the content.
If runAppTool still says the account is not connected, go back to step 2.
`.trim()
