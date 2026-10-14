/** Every server action returns this shape so the client can handle success and
 *  failure identically, including the database's own refusals — the receipt
 *  rule and the closed-period lock both surface here as `error`. */
export type ActionResult<T = unknown> =
  | { ok: true; data?: T; message?: string }
  | { ok: false; error: string };

export function fail(error: unknown): ActionResult<never> {
  const message =
    typeof error === "string"
      ? error
      : error instanceof Error
        ? error.message
        : (error as { message?: string })?.message ?? "Something went wrong";
  // Postgres raises come through with a prefix that means nothing to a user.
  return { ok: false, error: message.replace(/^(new row|null value|.*?)\s*violates.*?:\s*/i, "") };
}

export function ok<T>(data?: T, message?: string): ActionResult<T> {
  return { ok: true, data, message };
}
