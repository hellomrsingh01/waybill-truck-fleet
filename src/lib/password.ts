/**
 * A first password an operator hands to a customer.
 *
 * Readable over the phone but not guessable: no ambiguous glyphs (no l/1/I,
 * no O/0), and the entropy comes from crypto rather than Math.random. Shared
 * by the provisioning form and the password reset so the two cannot drift.
 *
 * Whatever this returns is temporary by construction — the account it is set
 * on carries `must_change_password`, and the middleware holds the user at
 * /reset-password until they choose their own.
 */
export function generatePassword() {
  const alphabet = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint32Array(16);
  crypto.getRandomValues(bytes);
  const body = Array.from(bytes, (n) => alphabet[n % alphabet.length]).join("");
  return `${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8, 12)}-${body.slice(12, 16)}`;
}
