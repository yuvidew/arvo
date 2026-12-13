// Constants for the google module: Calendar API settings, limits and the agent instructions.

/** Google Calendar endpoint that creates an event on the user's main calendar. */
export const CALENDAR_EVENTS_URL = 'https://www.googleapis.com/calendar/v3/calendars/primary/events'

/** Scope the user's Google connection needs so we can create events (and the Meet link inside them). */
export const CALENDAR_EVENTS_SCOPE = 'https://www.googleapis.com/auth/calendar.events'

/** Conference type that makes Google attach a Meet room to the event. */
export const MEET_CONFERENCE_TYPE = 'hangoutsMeet'

/** Length of a meeting when the customer does not say, in minutes. */
export const DEFAULT_MEETING_MINUTES = 30

/** Longest meeting the tool will book, in minutes (one day). */
export const MAX_MEETING_MINUTES = 24 * 60

/** Most guests one meeting may invite. */
export const MAX_ATTENDEES = 50

/**
 * Instructions that teach the chat agent how to book Google Meet meetings.
 * Written for the model, not for customers.
 */
export const GOOGLE_INSTRUCTIONS = `
## Google Meet tool

You can create a real Google Meet meeting on the customer's own Google Calendar with createMeetMeeting. When they ask for a Meet link, a meeting or a call, call it: never tell them to make the link themselves and never invent a link.
- You need a start time and the customer's time zone (an IANA name such as "Asia/Kolkata"). If you do not know their time zone from the conversation, ask once. Use the current date and time from the top of this prompt to resolve words like "today" or "tomorrow".
- Title: use what they said, otherwise "Meeting". Length defaults to 30 minutes.
- Only add guest emails the customer gave you. Guests receive a calendar invite by email.
- Reply with the Meet link, the date, time and time zone in one short message.
- If the tool says Google is not connected or needs calendar permission, tell the customer plainly to sign in to their account with Google and allow Calendar access, then try again.
`.trim()
