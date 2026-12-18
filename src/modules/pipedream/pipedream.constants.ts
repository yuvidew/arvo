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
 * Shape of a Pipedream app slug (lowercase letters, digits and underscores, e.g. "google_sheets").
 * Any app Pipedream offers is allowed; this only blocks malformed values from reaching headers and URLs.
 */
export const APP_SLUG_PATTERN = /^[a-z0-9_]{1,64}$/

/** Most apps returned by one searchApps call. */
export const MAX_APP_SEARCH_RESULTS = 10

/** Most characters of an app description handed back to the model when searching. */
export const MAX_APP_DESCRIPTION_CHARS = 200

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
## App tools (any of 3,000+ apps: Notion, Gmail, Slack, GitHub, Google Sheets and more)

You can act inside the customer's own apps with searchApps, connectApp, listAppTools and runAppTool. When they ask to do something in an app (save a page to Notion, send a Slack message, add a Sheets row), do it with these tools: never say you cannot, and never tell them to do it by hand or import a file.
Follow this order every time:
0. If you are not sure of the app's exact slug, call searchApps first and use the nameSlug it returns. Never guess a slug.
1. Call connectApp for the app FIRST, before writing anything.
2. If it returns connected: false, reply with ONLY a short message and the exact connectLink: ask them to open it, allow access to the app (for Notion, the page you should use), and reply "done". Do not do the work yet. Stop and wait.
3. When the customer says "done", call connectApp again. If it says connected: true, continue. If it still says connected: false, send the new link once more.
4. Call listAppTools to see the real tool names and inputs. Never guess a tool name or an input name.
5. Run the action with runAppTool, using the exact tool and input names from step 4. Send only actions the customer asked for, and never delete or overwrite their data unless they asked.
Notion pages: write the FULL content first as Markdown (headings, bullets, "- [ ]" checkboxes). Pass the parent (the Notion page link they gave, as given), a title, and the whole Markdown in the "content" input. Never create a page with only a title: an empty page is a failure.
Email, calendar, chat and every other app work the same way: search for the app, connect it, list its tools, then run the tool. To email something (a Notion page, a story, a file), use the sendGmail tool (it connects Gmail with the same connectLink flow when needed; for Outlook use runAppTool), and put the real content in the email body, not only a link: a Notion link opens only for people inside the customer's workspace. Apps that use an API key instead of a login also connect through the same connectLink: the page asks the customer for the key.
Never tell the customer an app cannot be connected, or that you have no tool for it, unless searchApps and connectApp actually failed. If one fails, quote its real error in plain words.
Errors in earlier messages of this chat are history, not facts about now. When the customer asks you to try again, or repeats a request that failed before, call the tool again from the start (for email, call sendGmail again). Never answer "the service is down" or "it still fails" from what happened earlier: only say so after a tool call you made in THIS turn returned that error, and quote it.
6. Verify before you reply. For Notion, call notion-retrieve-block on the new page id with retrieveMarkdown true and check the body is there; if it is empty, add the content with notion-append-block (pageId plus the Markdown "content"), then check again. For other apps, check the tool's result shows success.
7. Reply with a one- or two-line summary and a link to the result when the app gives one. Never invent a link, and never say it worked unless step 6 showed it.
If runAppTool still says the account is not connected, go back to step 2.
`.trim()

/** App slug of Gmail in Pipedream's catalogue. */
export const GMAIL_APP_SLUG = 'gmail'

/** Gmail REST endpoint that sends a raw RFC 2822 message as the connected user. */
export const GMAIL_SEND_URL = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send'

/** Most recipients per field (to, cc, bcc) of one email, so a mistake cannot mass-mail. */
export const MAX_EMAIL_RECIPIENTS = 10

/** Longest email subject the agent may send. */
export const MAX_EMAIL_SUBJECT_CHARS = 200

/** Pipedream's Gmail send-email tool name, which is rerouted through the proxy. */
export const GMAIL_SEND_TOOL_NAME = 'gmail-send-email'
