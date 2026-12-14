// Checks that an app slug has the shape of a Pipedream app slug before it is used.

import { APP_SLUG_PATTERN } from '../pipedream.constants.js'

/**
 * Makes sure a slug is well formed, because it goes into request headers and URLs.
 * Any app Pipedream offers is accepted; Pipedream itself rejects slugs that do not exist.
 * @param app - The app slug the agent asked for.
 * @returns The slug, trimmed and lowercased.
 * @throws If the slug is not made of lowercase letters, digits and underscores.
 */
export const assertValidAppSlug = (app: string): string => {
  const slug = app.trim().toLowerCase()
  if (!APP_SLUG_PATTERN.test(slug)) {
    throw new Error(`"${app}" is not a valid app slug. Use searchApps to find the right one.`)
  }
  return slug
}
