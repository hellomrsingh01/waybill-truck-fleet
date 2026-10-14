/**
 * Where to go after signing in.
 *
 * `?next=` is put there by the middleware, which means it comes from the URL,
 * which means a stranger can put anything in it. Only a path on this origin is
 * ever followed: `//evil.example` and `https://…` are discarded, so the sign-in
 * page cannot be turned into a redirector that launders someone else's link.
 */
export function safeNext(raw: string | null | undefined) {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/";
  return raw;
}
