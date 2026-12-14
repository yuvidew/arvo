// Builds the agent's tool set for any channel: the user's computer plus moving files in and out of the chat.
import { tool } from 'ai';
import { z } from 'zod';
import { toSafeFileName } from '../../shared/utils/file-names.js';
import { safely } from '../../shared/utils/safely.js';
import { createSandboxTools, OUTPUTS_DIR, readSandboxFile, UPLOADS_DIR, writeSandboxFile } from '../daytona/index.js';
import { createGoogleTools } from '../google/index.js';
import { createPipedreamTools } from '../pipedream/index.js';
import { DEFAULT_MAX_UPLOAD_BYTES } from './channels.constants.js';
/**
 * Creates the tools a chat agent has on a channel.
 * @param options - The channel's owner lookup, download and send functions.
 * @returns Computer tools plus importUserFile and sendFileToUser.
 */
export const createChannelTools = ({ getOwnerKey, downloadFile, sendFile, maxUploadBytes = DEFAULT_MAX_UPLOAD_BYTES }) => ({
    ...createSandboxTools(getOwnerKey),
    // The owner key is the Clerk user id, which is also how we find that person's Google account
    ...createGoogleTools(getOwnerKey),
    // Connected apps (Notion first) through Pipedream, keyed by the same Clerk user id
    ...createPipedreamTools(getOwnerKey),
    importUserFile: tool({
        description: 'Copy a file the customer sent into your computer so you can read or edit it. Use the fileId from the "[Attached file ...]" note. Returns the path of the copy.',
        inputSchema: z.object({
            fileId: z.string().describe('The fileId exactly as shown in the attached-file note.'),
            fileName: z.string().describe('The file name shown in the attached-file note.')
        }),
        execute: ({ fileId, fileName }) => safely(async () => {
            const data = Buffer.from(await downloadFile(fileId));
            const path = `${UPLOADS_DIR}/${toSafeFileName(fileName, 'upload')}`;
            await writeSandboxFile(getOwnerKey(), path, data);
            return { path, bytes: data.length };
        })
    }),
    sendFileToUser: tool({
        description: `Send a file from your computer to the customer in this chat. This is the only way they receive a file. Finished files belong in the "${OUTPUTS_DIR}/" folder.`,
        inputSchema: z.object({
            path: z.string().describe('Path of the file on your computer, relative to the home folder.'),
            caption: z.string().max(1000).optional().describe('Optional short text shown under the file.')
        }),
        execute: ({ path, caption }) => safely(async () => {
            const data = await readSandboxFile(getOwnerKey(), path);
            if (data.length > maxUploadBytes) {
                throw new Error(`That file is larger than the ${Math.floor(maxUploadBytes / 1024 / 1024)} MB limit for sending.`);
            }
            if (data.length === 0)
                throw new Error('That file is empty.');
            const fileName = toSafeFileName(path, 'file');
            await sendFile(data, fileName, caption);
            return { sent: true, fileName, bytes: data.length };
        })
    })
});
