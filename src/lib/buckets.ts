/* Storage bucket names. Kept out of `attachments.ts` because a "use server"
   module may only export async functions — a plain constant there fails the
   build, and both the browser and the server need this one. */
export const TRIP_FILES = "trip-files";
