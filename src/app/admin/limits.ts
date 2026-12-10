/* Plain constants for the operator console. They live here rather than beside
   the actions that use them because a "use server" module may export only
   async functions — `next build` catches that, `tsc` does not. */

/** Shortest password an operator may set on a customer's owner account. */
export const MIN_OWNER_PASSWORD = 10;
