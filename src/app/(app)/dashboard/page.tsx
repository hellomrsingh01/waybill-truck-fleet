/**
 * `/dashboard` is an alias for the command centre at `/`.
 *
 * People arriving from other fleet software type this path out of habit, and a
 * 404 is a poor greeting. One implementation, two routes — Next requires the
 * route config to be declared here rather than re-exported.
 */
export { default } from "../page";

export const dynamic = "force-dynamic";
