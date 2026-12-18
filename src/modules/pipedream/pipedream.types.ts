// Types for the pipedream module.

/** Returns the Clerk user id whose connected apps to use. */
export type PipedreamUserGetter = () => string

/** One app found in Pipedream's catalogue, as shown to the model. */
export interface AppSummary {
  /** The slug to pass to connectApp, listAppTools and runAppTool, e.g. "google_sheets". */
  nameSlug: string
  /** Display name, e.g. "Google Sheets". */
  name: string
  /** What the app does (shortened). */
  description: string
}

/** One app tool, as shown to the model. */
export interface AppToolSummary {
  /** The tool's name, to pass back to runAppTool. */
  name: string
  /** What the tool does (shortened). */
  description: string
  /** JSON Schema of the tool's inputs. */
  inputSchema: unknown
}

/** What the agent supplies to run one app tool. */
export interface RunAppToolInput {
  app: string
  toolName: string
  args?: Record<string, unknown>
}

/** Whether an app is connected, plus the link to connect it when it is not. */
export interface ConnectLinkResult {
  /** True when the customer has already connected the app: no link is needed. */
  connected: boolean
  /** The page the customer opens to connect the app (only when not connected). */
  connectLink?: string
  /** When the link stops working (ISO time), if known. */
  expiresAt?: string
}

/** What the agent supplies to send an email through the customer's Gmail. */
export interface SendGmailInput {
  to: string[]
  cc?: string[]
  bcc?: string[]
  subject: string
  /** Message text, or HTML when `html` is true. */
  body: string
  html?: boolean
}

/** Result of sendGmail: sent, or a connect link when Gmail is not connected yet. */
export type SendGmailResult = { sent: true; messageId: string } | ConnectLinkResult
