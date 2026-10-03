/**
 * Where this build of the extension talks to.
 *
 * A file of its own so that packaging for production is a one-line change
 * rather than a search through the source — and so the value is visible to
 * anyone reviewing what the extension connects to, which is the first thing a
 * store reviewer and a cautious user both want to know.
 *
 * Changing this also means changing `host_permissions` in the manifest. The two
 * must agree: a fetch to an origin the manifest does not list is blocked, and
 * the failure looks like a network error rather than a permission problem.
 */
export const HIRELENS_ORIGIN = "http://localhost:3010";
