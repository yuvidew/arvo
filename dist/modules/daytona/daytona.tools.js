// AI SDK tool definitions that give a chat agent its own computer: shell, files and desktop.
import { tool } from 'ai';
import { z } from 'zod';
import { DEFAULT_COMMAND_TIMEOUT_SECONDS, MAX_COMMAND_TIMEOUT_SECONDS, SCREENSHOT_MEDIA_TYPE } from './daytona.constants.js';
import { safely } from '../../shared/utils/safely.js';
import { readSandboxText, runCommand, runDesktopAction, writeSandboxFile } from './daytona.service.js';
/**
 * Builds the computer tools for a chat agent.
 * The key getter is called on every tool call, so one tool set serves every chat.
 * @param getKey - Returns the id of whoever's computer to use (for example the Telegram chat id).
 * @returns Tools to spread into the agent's tool set.
 */
export const createSandboxTools = (getKey) => ({
    runCommand: tool({
        description: 'Run a shell command on your private Linux computer (Python 3 available, internet on). Use it to install packages (pip install ...), run Python or shell scripts, and process files. Files persist between messages. Paths are relative to the home folder.',
        inputSchema: z.object({
            command: z.string().describe('The shell command. For longer programs, write a script file first with writeFile, then run it.'),
            cwd: z.string().optional().describe('Working folder; defaults to the home folder.'),
            timeoutSeconds: z
                .number()
                .int()
                .min(1)
                .max(MAX_COMMAND_TIMEOUT_SECONDS)
                .optional()
                .describe(`Seconds before the command is stopped (default ${DEFAULT_COMMAND_TIMEOUT_SECONDS}).`)
        }),
        execute: ({ command, cwd, timeoutSeconds }) => safely(() => runCommand(getKey(), command, cwd, timeoutSeconds))
    }),
    writeFile: tool({
        description: 'Create or overwrite a text file on your computer (for example a Python script). Parent folders are created.',
        inputSchema: z.object({
            path: z.string().describe('File path, relative to the home folder.'),
            content: z.string().describe('Full text content of the file.')
        }),
        execute: ({ path, content }) => safely(async () => {
            await writeSandboxFile(getKey(), path, Buffer.from(content, 'utf8'));
            return { path, bytes: Buffer.byteLength(content, 'utf8') };
        })
    }),
    readFile: tool({
        description: 'Read a text file from your computer (long files are cut). For PDFs or binary files, extract text with runCommand instead.',
        inputSchema: z.object({
            path: z.string().describe('File path, relative to the home folder.')
        }),
        execute: ({ path }) => safely(async () => ({ path, text: await readSandboxText(getKey(), path) }))
    }),
    computerUse: tool({
        description: 'See and control the desktop of your computer like a person would: take a screenshot, click, type, press keys, scroll, drag. Every call returns a fresh screenshot. Start with action "screenshot". Coordinates are pixels in the latest screenshot. Prefer runCommand when a script can do the job.',
        inputSchema: z.object({
            action: z.enum(['screenshot', 'click', 'move', 'type', 'key', 'scroll', 'drag']),
            x: z.number().int().optional().describe('Pixel x for click, move, scroll, and the start of drag.'),
            y: z.number().int().optional().describe('Pixel y for click, move, scroll, and the start of drag.'),
            toX: z.number().int().optional().describe('End pixel x for drag.'),
            toY: z.number().int().optional().describe('End pixel y for drag.'),
            button: z.enum(['left', 'right', 'middle']).optional().describe('Mouse button for click (default left).'),
            double: z.boolean().optional().describe('Double click.'),
            text: z.string().optional().describe('Text to type (action "type").'),
            keys: z.string().optional().describe('Key or chord for action "key", e.g. "enter", "ctrl+s", "alt+tab".'),
            direction: z.enum(['up', 'down', 'left', 'right']).optional().describe('Scroll direction.'),
            amount: z.number().int().min(1).max(20).optional().describe('Scroll ticks (default 3).')
        }),
        execute: (input) => safely(() => runDesktopAction(getKey(), input)),
        // The model sees the screenshot as an image, not as a wall of base64 text
        toModelOutput: ({ output }) => {
            if ('error' in output)
                return { type: 'error-text', value: output.error };
            return {
                type: 'content',
                value: [
                    { type: 'text', text: output.note },
                    ...(output.screenshotBase64
                        ? [{ type: 'file', mediaType: SCREENSHOT_MEDIA_TYPE, data: { type: 'data', data: output.screenshotBase64 } }]
                        : [])
                ]
            };
        }
    })
});
