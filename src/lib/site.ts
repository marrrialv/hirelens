/**
 * The absolute origin the product is served from.
 *
 * One resolver, used everywhere an absolute URL is unavoidable: the
 * `metadataBase` that OpenGraph and canonical URLs are built on, the sitemap,
 * the OAuth redirect, and links inside email. It lived in the mailer, which
 * meant the root layout would have imported the email stack to learn its own
 * address.
 *
 * Precedence: an explicit `NEXT_PUBLIC_SITE_URL`, then the URL Vercel assigns
 * a production deployment, then the dev server. The dev fallback is 3010
 * because that is the port `.claude/launch.json` and every other fallback in
 * the codebase use — it was 3000 here, which quietly disagreed with the rest.
 *
 * ## This is a build-time value
 *
 * `NEXT_PUBLIC_*` variables are inlined when `next build` runs, and the sitemap,
 * robots and OpenGraph image are prerendered then as well. Setting the variable
 * on the running server changes nothing — a fact verified the hard way: a
 * production server started with the origin set still served a sitemap of
 * `localhost:3010` URLs, because the build before it had not had it.
 *
 * So in production this fails closed, the way `SESSION_SECRET` does. The
 * alternative is a launch whose sitemap points search engines at localhost and
 * whose password-reset emails link somewhere the recipient cannot reach, with
 * no error anywhere. A build that stops and names the variable is the better
 * outcome. On Vercel nothing needs setting: the production URL is present at
 * build time. Elsewhere, put `NEXT_PUBLIC_SITE_URL` in the build environment —
 * for a local production build, `.env.local` is read by `next build`.
 */
export function siteOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) return configured.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "NEXT_PUBLIC_SITE_URL must be set in the build environment for a production build (e.g. https://hirelens.example). It is inlined by `next build`, so setting it only on the running server has no effect.",
    );
  }
  return "http://localhost:3010";
}
