/**
 * SEC-02B: the ONE check for a link the app may hand to the system browser (recipe source, recipe video).
 * A link is usable only when it is an `https://` URL with a real host name, so a cleartext page never opens
 * from the app (ATS does not cover the system browser). Every other value gives null and the link is hidden.
 *
 * Accepted: `https://` (any letter case), a host made of DNS labels (letters, digits, hyphens, at least one
 * dot, an alphabetic top-level part of 2+ letters), an optional port, then an optional path, query or fragment.
 * Refused: http and every other scheme, empty or blank text, a missing host, `user:pass@` credentials, an IP
 * address or a single-label host ("localhost"), spaces or control characters inside, and anything over 2048
 * characters. Pure: no network, no URL polyfill.
 */
const MAX_LENGTH = 2048;
// A DNS label: 1 to 63 letters, digits or hyphens, not starting or ending with a hyphen (no lookbehind: Hermes-safe).
const LABEL = '[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?';
const HTTPS_URL = new RegExp(
  `^https://((?:${LABEL}\\.)+[a-z]{2,63})(?::(\\d{1,5}))?([/?#][^\\s]*)?$`,
  'i',
);

/** True when the text has whitespace or a control character (U+0000..U+001F, U+007F). */
function hasBlankOrControl(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) {
      return true;
    }
  }
  return /\s/.test(text);
}

/** The link to open, or null when it must be hidden. Leading and trailing blanks are ignored. */
export function safeHttpsURL(url: unknown): string | null {
  if (typeof url !== 'string') {
    return null;
  }
  const text = url.trim();
  if (text === '' || text.length > MAX_LENGTH || hasBlankOrControl(text)) {
    return null;
  }
  const m = HTTPS_URL.exec(text);
  if (!m) {
    return null;
  }
  const port = m[2] === undefined ? null : Number(m[2]);
  if (port !== null && (port < 1 || port > 65535)) {
    return null;
  }
  return `https://${text.slice('https://'.length)}`;
}
