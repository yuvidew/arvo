// Checks that an app slug is one the agent may use through Pipedream.
import { ALLOWED_APPS } from '../pipedream.constants.js';
/**
 * Makes sure the agent only reaches apps we chose to allow.
 * @param app - The app slug the agent asked for.
 * @returns The same slug, typed as an allowed app.
 * @throws If the slug is not in ALLOWED_APPS.
 */
export const assertAllowedApp = (app) => {
    if (!ALLOWED_APPS.includes(app)) {
        throw new Error(`"${app}" is not available. Allowed apps: ${ALLOWED_APPS.join(', ')}.`);
    }
    return app;
};
