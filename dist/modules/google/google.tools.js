// AI SDK tool definition that lets a chat agent book a Google Meet meeting for the customer.
import { tool } from 'ai';
import { z } from 'zod';
import { safely } from '../../shared/utils/safely.js';
import { DEFAULT_MEETING_MINUTES, MAX_ATTENDEES, MAX_MEETING_MINUTES } from './google.constants.js';
import { createMeetMeeting } from './google.service.js';
/** Local date-time as "YYYY-MM-DDTHH:mm:ss" (no offset). */
const LOCAL_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/;
/**
 * Builds the Google tools for a chat agent.
 * The getter is called on every tool call, so one tool set serves every chat.
 * @param getClerkUserId - Returns the Clerk user whose Google account to use.
 * @returns Tools to spread into the agent's tool set.
 */
export const createGoogleTools = (getClerkUserId) => ({
    createMeetMeeting: tool({
        description: "Create a real Google Meet meeting on the customer's own Google Calendar and get its join link. Guests you list receive a calendar invite by email.",
        inputSchema: z.object({
            title: z.string().min(1).max(200).describe('Meeting title. Use "Meeting" if the customer gave none.'),
            startDateTime: z
                .string()
                .regex(LOCAL_DATE_TIME)
                .describe('Local start time as YYYY-MM-DDTHH:mm:ss with NO offset or Z, in the customer\'s time zone.'),
            timeZone: z.string().min(1).describe('IANA time zone of startDateTime, e.g. "Asia/Kolkata" or "America/New_York".'),
            durationMinutes: z
                .number()
                .int()
                .min(5)
                .max(MAX_MEETING_MINUTES)
                .optional()
                .describe(`Length in minutes (default ${DEFAULT_MEETING_MINUTES}).`),
            description: z.string().max(2000).optional().describe('Optional agenda shown in the invite.'),
            attendeeEmails: z.array(z.string().email()).max(MAX_ATTENDEES).optional().describe('Guest emails the customer gave you.')
        }),
        execute: (input) => safely(() => createMeetMeeting(getClerkUserId(), input))
    })
});
