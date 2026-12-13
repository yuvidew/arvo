// Helpers for working with local date-times that carry no UTC offset.

/**
 * Adds minutes to a local "YYYY-MM-DDTHH:mm:ss" time without involving the server's time zone.
 * @param localDateTime - Local time with no offset.
 * @param minutes - Minutes to add.
 * @returns The new local time in the same format.
 * @throws If the input is not a valid local date-time.
 */
export const addMinutes = (localDateTime: string, minutes: number): string => {
  // Reading it as UTC and writing it back as UTC keeps the wall-clock digits intact (no DST shifts)
  const date = new Date(`${localDateTime}Z`)
  if (Number.isNaN(date.getTime())) throw new Error(`"${localDateTime}" is not a valid date-time. Use YYYY-MM-DDTHH:mm:ss.`)
  return new Date(date.getTime() + minutes * 60_000).toISOString().slice(0, 19)
}
