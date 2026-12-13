// Business logic for the google module: books a Google Calendar event with a Meet link for a Clerk user.

import { randomUUID } from 'node:crypto'
import { getGoogleAccessToken } from '../clerk/index.js'
import {
  CALENDAR_EVENTS_SCOPE,
  CALENDAR_EVENTS_URL,
  DEFAULT_MEETING_MINUTES,
  MEET_CONFERENCE_TYPE
} from './google.constants.js'
import type { GoogleEventResponse, MeetMeetingInput, MeetMeetingResult } from './google.types.js'
import { addMinutes } from './utils/local-time.js'

/**
 * Creates a Google Calendar event with a Meet room on the user's own calendar.
 * @param clerkUserId - The Clerk user whose connected Google account is used.
 * @param input - Title, start, time zone, length, agenda and guests.
 * @returns The Meet link and the calendar link.
 * @throws If Google is not connected, lacks calendar permission, or rejects the request.
 */
export const createMeetMeeting = async (clerkUserId: string, input: MeetMeetingInput): Promise<MeetMeetingResult> => {
  const google = await getGoogleAccessToken(clerkUserId)
  if (!google) {
    throw new Error('Google is not connected to this account. The customer must sign in with Google and allow Calendar access.')
  }
  // Scopes are only listed when Clerk knows them; an empty list means "unknown", so let Google decide
  if (google.scopes.length > 0 && !google.scopes.some((scope) => scope.endsWith('/calendar.events') || scope.endsWith('/calendar'))) {
    throw new Error(`Google is connected but Calendar permission (${CALENDAR_EVENTS_SCOPE}) was not granted. The customer must reconnect Google and allow Calendar access.`)
  }

  const { title, startDateTime, timeZone, description, attendeeEmails = [] } = input
  const endDateTime = addMinutes(startDateTime, input.durationMinutes ?? DEFAULT_MEETING_MINUTES)

  // conferenceDataVersion=1 makes Google honour createRequest; sendUpdates=all emails the guests
  const response = await fetch(`${CALENDAR_EVENTS_URL}?conferenceDataVersion=1&sendUpdates=all`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${google.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      summary: title,
      description,
      start: { dateTime: startDateTime, timeZone },
      end: { dateTime: endDateTime, timeZone },
      attendees: attendeeEmails.map((email) => ({ email })),
      // requestId must be unique per request so Google creates a fresh room
      conferenceData: { createRequest: { requestId: randomUUID(), conferenceSolutionKey: { type: MEET_CONFERENCE_TYPE } } }
    })
  })
  const event = (await response.json().catch(() => ({}))) as GoogleEventResponse
  if (!response.ok) throw new Error(`Google Calendar refused the request: ${event.error?.message ?? response.status}`)
  if (!event.hangoutLink) throw new Error('Google created the event but did not return a Meet link.')

  return {
    meetLink: event.hangoutLink,
    calendarLink: event.htmlLink ?? '',
    title: event.summary ?? title,
    start: startDateTime,
    timeZone
  }
}
