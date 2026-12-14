// Shared wrapper that turns a thrown error into a tool result the model can react to.

/**
 * Wraps a service call so a failure becomes a result the model can react to
 * (fix the input, try another route, or tell the customer) instead of crashing the turn.
 * @param fn - The async work to run.
 * @param fallbackMessage - Message used when the thrown value is not an Error.
 * @returns The work's result, or `{ error }` when it throws.
 */
export const safely = async <T>(
  fn: () => Promise<T>,
  fallbackMessage = 'That did not work.'
): Promise<T | { error: string }> => {
  try {
    return await fn()
  } catch (err) {
    // Message only: never leak keys or stack traces into the transcript
    return { error: err instanceof Error ? err.message : fallbackMessage }
  }
}
