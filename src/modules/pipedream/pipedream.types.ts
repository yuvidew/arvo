// Types for the pipedream module.

import type { ALLOWED_APPS } from './pipedream.constants.js'

/** Returns the Clerk user id whose connected apps to use. */
export type PipedreamUserGetter = () => string

/** An app slug the agent is allowed to use, e.g. "notion". */
export type AllowedApp = (typeof ALLOWED_APPS)[number]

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
