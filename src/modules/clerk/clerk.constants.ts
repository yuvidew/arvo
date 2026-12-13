// Constants for the clerk module: env names and the OAuth device authorization endpoints.

/** Env var holding Clerk's publishable key (its Frontend API host is encoded inside it). */
export const ENV_CLERK_PUBLISHABLE_KEY = 'CLERK_PUBLISHABLE_KEY'

/** Env var holding the client id of the Clerk OAuth app (a public client, so there is no secret). */
export const ENV_CLERK_OAUTH_CLIENT_ID = 'CLERK_OAUTH_CLIENT_ID'
export const ENV_CLERK_OAUTH_CLIENT_SECRET = 'CLERK_OAUTH_CLIENT_SECRET'

/** Scopes requested: only enough to learn who the user is. No refresh token is requested or kept. */
export const DEVICE_SCOPES = 'openid profile email'

/** Grant type sent when polling the token endpoint for a device code. */
export const DEVICE_GRANT_TYPE = 'urn:ietf:params:oauth:grant-type:device_code'

/** Frontend API path that starts a device authorization. */
export const DEVICE_AUTHORIZATION_PATH = '/oauth/device_authorization'

/** Frontend API path that exchanges an approved device code for tokens. */
export const TOKEN_PATH = '/oauth/token'

/** Frontend API path that returns the signed-in user's profile for an access token. */
export const USERINFO_PATH = '/oauth/userinfo'

/** Env var holding Clerk's secret key, used for Backend API calls such as reading a user's Google token. */
export const ENV_CLERK_SECRET_KEY = 'CLERK_SECRET_KEY'

/** Base URL of Clerk's Backend API. */
export const CLERK_BACKEND_API_URL = 'https://api.clerk.com/v1'

/** Provider ids Clerk may use for "Google", newest first (older instances still use the "oauth_" form). */
export const GOOGLE_PROVIDER_IDS = ['google', 'oauth_google'] as const

/** Seconds added to the polling interval each time Clerk answers "slow_down" (per RFC 8628). */
export const SLOW_DOWN_INCREMENT_SECONDS = 5
