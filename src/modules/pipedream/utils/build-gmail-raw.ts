// Builds the base64url-encoded RFC 2822 message that Gmail's messages.send endpoint expects.

import type { SendGmailInput } from '../pipedream.types.js'

/**
 * Encodes bytes of text as base64url (the variant Gmail's `raw` field requires).
 * @param text - UTF-8 text to encode.
 * @returns URL-safe base64 without padding.
 */
const toBase64Url = (text: string): string => Buffer.from(text, 'utf8').toString('base64url')

/**
 * Encodes a header value so non-ASCII characters (Hindi, emoji) survive.
 * @param value - Header text, e.g. the subject.
 * @returns The value untouched when plain ASCII, otherwise an RFC 2047 encoded word.
 */
const encodeHeader = (value: string): string =>
  /^[\x20-\x7e]*$/.test(value) ? value : `=?UTF-8?B?${Buffer.from(value, 'utf8').toString('base64')}?=`

/**
 * Removes line breaks so a value can never start a new header (header injection).
 * @param value - Any header value.
 * @returns The value on a single line.
 */
const singleLine = (value: string): string => value.replace(/[\r\n]+/g, ' ').trim()

/**
 * Builds the `raw` field for Gmail's send endpoint.
 * @param input - Recipients, subject and body.
 * @returns The whole message as base64url.
 */
export const buildGmailRaw = ({ to, cc, bcc, subject, body, html = false }: SendGmailInput): string => {
  const headers = [
    `To: ${to.map(singleLine).join(', ')}`,
    cc?.length ? `Cc: ${cc.map(singleLine).join(', ')}` : null,
    bcc?.length ? `Bcc: ${bcc.map(singleLine).join(', ')}` : null,
    `Subject: ${encodeHeader(singleLine(subject))}`,
    'MIME-Version: 1.0',
    `Content-Type: text/${html ? 'html' : 'plain'}; charset="UTF-8"`,
    // Base64 body keeps any character and long lines valid
    'Content-Transfer-Encoding: base64'
  ].filter((line): line is string => line !== null)
  // Wrap the body at 76 chars as the MIME spec asks
  const encodedBody = Buffer.from(body, 'utf8').toString('base64').replace(/(.{76})/g, '$1\r\n')
  return toBase64Url(`${headers.join('\r\n')}\r\n\r\n${encodedBody}`)
}
