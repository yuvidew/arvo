// Turns a Pipedream/MCP error into a message that includes Pipedream's real reason, so the agent does not guess.
/** Key under which Pipedream's MCP server puts the upstream error text in an error's data. */
const UPSTREAM_ERROR_KEY = 'com.pipedream/upstreamError';
/**
 * Builds an error message that includes Pipedream's upstream reason when it gave one.
 * The generic MCP message ("connection rejected") hides causes such as a plan limit.
 * @param err - Whatever was thrown by the SDK or the MCP client.
 * @param fallbackMessage - Used when the thrown value is not an Error.
 * @returns The error message, followed by Pipedream's upstream reason when present.
 */
export const explainPipedreamError = (err, fallbackMessage) => {
    if (!(err instanceof Error))
        return fallbackMessage;
    // McpError carries the upstream details on `data`; SDK errors carry the HTTP body on `body`
    const data = err.data;
    const body = err.body;
    const upstream = data?.[UPSTREAM_ERROR_KEY] ?? body?.error;
    return typeof upstream === 'string' && !err.message.includes(upstream) ? `${err.message} Reason: ${upstream}` : err.message;
};
