// Types for the google module.

/** Returns the Clerk user id whose Google account to use. */
export type GoogleUserGetter = () => string

/** What the agent supplies to book a meeting. */
export interface MeetMeetingInput {
  /** Meeting title shown on the calendar. */
  title: string
  /** Local start time as "YYYY-MM-DDTHH:mm:ss" with no offset. */
  startDateTime: string
  /** IANA time zone the start time is in, e.g. "Asia/Kolkata". */
  timeZone: string
  /** Length in minutes. */
  durationMinutes?: number
  /** Optional agenda text. */
  description?: string
  /** Guests to invite by email. */
  attendeeEmails?: string[]
}

/** What the agent gets back after a meeting is booked. */
export interface MeetMeetingResult {
  /** The Google Meet link guests join with. */
  meetLink: string
  /** Link to the event in Google Calendar. */
  calendarLink: string
  /** Meeting title. */
  title: string
  /** Start as sent to Google (local time plus zone). */
  start: string
  /** Time zone of the start. */
  timeZone: string
}

/** The parts of Google's created-event response that we use. */
export interface GoogleEventResponse {
  hangoutLink?: string
  htmlLink?: string
  summary?: string
  error?: { message?: string; code?: number }
}
