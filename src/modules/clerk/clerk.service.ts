// Talks to Clerk's Frontend API to run the OAuth device authorization flow and identify the approving user.

import { requireEnv } from '../../shared/config/env.js'
import {
  CLERK_BACKEND_API_URL,
  DEVICE_AUTHORIZATION_PATH,
  DEVICE_GRANT_TYPE,
  DEVICE_SCOPES,
  ENV_CLERK_OAUTH_CLIENT_ID,
  ENV_CLERK_OAUTH_CLIENT_SECRET,
  ENV_CLERK_PUBLISHABLE_KEY,
  ENV_CLERK_SECRET_KEY,
  GOOGLE_PROVIDER_IDS,
  TOKEN_PATH,
  USERINFO_PATH
} from './clerk.constants.js'
import type { ClerkTokenList, DeviceAuthorization, DevicePollResult, GoogleAccessToken } from './clerk.types.js'

/**
 * Works out the Frontend API base URL from the publishable key.
 * The key is "pk_<env>_<base64(host$)>", so decoding it gives the instance's own domain.
 * @returns The base URL, e.g. "https://thorough-bird-8943.clerk.accounts.dev".
 * @throws If the key is not a valid Clerk publishable key.
 */
export const getFrontendApiUrl = (): string => {
  const encoded = requireEnv(ENV_CLERK_PUBLISHABLE_KEY).split('_')[2]
  const host = encoded ? Buffer.from(encoded, 'base64').toString('utf8').replace(/\$$/, '') : ''
  if (!host) throw new Error(`${ENV_CLERK_PUBLISHABLE_KEY} is not a valid Clerk publishable key.`)
  return `https://${host}`
}

/**
 * POSTs form-encoded data to a Frontend API path and parses the JSON answer.
 * @param path - The endpoint path.
 * @param form - Form fields to send.
 * @returns The HTTP status and parsed JSON body (empty object if the body is not JSON).
 */
const postForm = async (
  path: string,
  form: Record<string, string>
): Promise<{ ok: boolean; body: Record<string, unknown> }> => {
  const response = await fetch(`${getFrontendApiUrl()}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    // The Clerk OAuth app is confidential, so every call must authenticate with the client secret
    body: new URLSearchParams({ ...form, client_secret: requireEnv(ENV_CLERK_OAUTH_CLIENT_SECRET) })
  })
  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>
  return { ok: response.ok, body }
}

/**
 * Starts a device authorization: Clerk hands back a code for the user and a secret code for us.
 * @returns The codes, the approval page and the timing rules.
 * @throws If Clerk rejects the request (for example the device grant is not enabled on the app).
 */
export const startDeviceAuthorization = async (): Promise<DeviceAuthorization> => {
  const { ok, body } = await postForm(DEVICE_AUTHORIZATION_PATH, {
    client_id: requireEnv(ENV_CLERK_OAUTH_CLIENT_ID),
    scope: DEVICE_SCOPES
  })
  if (!ok) throw new Error(`Clerk device authorization failed: ${String(body.error ?? 'unknown error')}`)
  return {
    deviceCode: String(body.device_code),
    userCode: String(body.user_code),
    verificationUri: String(body.verification_uri),
    verificationUriComplete: String(body.verification_uri_complete),
    expiresIn: Number(body.expires_in),
    interval: Number(body.interval)
  }
}

/**
 * Asks Clerk once whether the user has approved yet.
 * @param deviceCode - The secret device code from startDeviceAuthorization.
 * @returns The state of the request; "approved" carries the access token.
 * @throws On an unexpected OAuth error, such as a misconfigured client.
 */
export const pollDeviceToken = async (deviceCode: string): Promise<DevicePollResult> => {
  const { ok, body } = await postForm(TOKEN_PATH, {
    client_id: requireEnv(ENV_CLERK_OAUTH_CLIENT_ID),
    grant_type: DEVICE_GRANT_TYPE,
    device_code: deviceCode
  })
  if (ok && typeof body.access_token === 'string') return { status: 'approved', accessToken: body.access_token }
  switch (body.error) {
    case 'authorization_pending':
      return { status: 'pending' }
    case 'slow_down':
      return { status: 'slow_down' }
    case 'access_denied':
      return { status: 'denied' }
    case 'expired_token':
      return { status: 'expired' }
    default:
      throw new Error(`Clerk token request failed: ${String(body.error ?? 'unknown error')}`)
  }
}

/**
 * Reads a user's current Google access token from Clerk (Clerk refreshes it when it expires).
 * @param clerkUserId - The Clerk user id, e.g. "user_2abc...".
 * @returns The token and the scopes it was granted, or null if the user has not connected Google.
 * @throws If Clerk rejects the request for a reason other than "no such connection".
 */
export const getGoogleAccessToken = async (clerkUserId: string): Promise<GoogleAccessToken | null> => {
  for (const provider of GOOGLE_PROVIDER_IDS) {
    const response = await fetch(
      `${CLERK_BACKEND_API_URL}/users/${encodeURIComponent(clerkUserId)}/oauth_access_tokens/${provider}`,
      { headers: { Authorization: `Bearer ${requireEnv(ENV_CLERK_SECRET_KEY)}` } }
    )
    // 404 / 422 mean this provider id is unknown to the instance: try the next spelling
    if (response.status === 404 || response.status === 422) continue
    if (!response.ok) throw new Error(`Clerk could not read the Google connection: ${response.status}`)
    const body = (await response.json()) as ClerkTokenList
    // The endpoint answers with a bare array, or { data: [...] } when paginated
    const first = (Array.isArray(body) ? body : body.data)?.[0]
    if (first?.token) return { token: first.token, scopes: first.scopes ?? [] }
    return null
  }
  return null
}

/**
 * Finds out which Clerk user approved the request.
 * @param accessToken - The access token returned once the user approved.
 * @returns The Clerk user id (for example "user_2abc...").
 * @throws If Clerk does not return a user id.
 */
export const getClerkUserId = async (accessToken: string): Promise<string> => {
  const response = await fetch(`${getFrontendApiUrl()}${USERINFO_PATH}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` }
  })
  const body = (await response.json().catch(() => ({}))) as { user_id?: string; sub?: string }
  const userId = body.user_id ?? body.sub
  if (!response.ok || !userId) throw new Error(`Clerk userinfo failed: ${response.status}`)
  return userId
}
