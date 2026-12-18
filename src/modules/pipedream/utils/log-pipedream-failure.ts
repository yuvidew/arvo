// Logs a Pipedream failure with a safe summary of the config in use, so a bad deployed env var is visible in the logs.

import { ENV_PIPEDREAM_CLIENT_ID, ENV_PIPEDREAM_CLIENT_SECRET, ENV_PIPEDREAM_ENVIRONMENT, ENV_PIPEDREAM_PROJECT_ID } from '../pipedream.constants.js'
import { explainPipedreamError } from './explain-pipedream-error.js'

/** Characters of an id kept in logs: enough to compare with the dashboard, not enough to be a secret. */
const VISIBLE_ID_CHARS = 4

/**
 * Masks an id so only its first and last few characters show.
 * @param value - The raw env var value, possibly undefined.
 * @returns "(missing)" when unset, otherwise a masked form with the length, e.g. "proj…zZ (len 12)".
 */
const maskId = (value: string | undefined): string => {
  if (!value) return '(missing)'
  const trimmed = value.trim()
  const edge = trimmed.length > VISIBLE_ID_CHARS * 2 ? VISIBLE_ID_CHARS : 1
  // Report the length too: it exposes stray spaces or quotes pasted into the dashboard
  return `${trimmed.slice(0, edge)}…${trimmed.slice(-edge)} (len ${value.length})`
}

/**
 * Prints one log line for a failed Pipedream call, including the config the deployment sees.
 * Never prints the client secret.
 * @param context - Which tool or step failed, e.g. "connectApp".
 * @param err - The thrown value.
 */
export const logPipedreamFailure = (context: string, err: unknown): void => {
  console.error(
    `[pipedream] ${context} failed: ${explainPipedreamError(err, 'unknown error')}`,
    {
      projectId: maskId(process.env[ENV_PIPEDREAM_PROJECT_ID]),
      environment: process.env[ENV_PIPEDREAM_ENVIRONMENT] ?? '(missing)',
      clientId: maskId(process.env[ENV_PIPEDREAM_CLIENT_ID]),
      clientSecretSet: Boolean(process.env[ENV_PIPEDREAM_CLIENT_SECRET])
    }
  )
}
