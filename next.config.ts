import type { NextConfig } from "next";

const production = process.env.NODE_ENV === "production";

/**
 * Security headers, on every response.
 *
 * ## What the browser is allowed to load
 *
 * Audited before this was written: the page loads nothing from outside its own
 * origin. Fonts are self-hosted by next/font, every logo is inline SVG, there
 * are no third-party scripts, and no client-side fetch leaves the origin — the
 * model, the mailer and the calendar API are all called from the server. So
 * `default-src 'self'` is the truth rather than an aspiration, and the policy
 * only widens where the framework itself needs it.
 *
 * ## The two allowances, and why
 *
 * `script-src 'unsafe-inline'`: Next injects inline hydration scripts, and this
 * app adds three of its own (theme, reveal arming, the marquee's SVG). A
 * nonce-based policy would remove the allowance but requires middleware to
 * mint a nonce per request, which opts every page out of static rendering.
 * That is the right next step once traffic justifies it; until then this
 * policy still refuses every *external* script, which is the injection that
 * matters.
 *
 * `style-src 'unsafe-inline'`: React writes `style=""` attributes and next/font
 * writes a `<style>` block. Neither can be nonced.
 *
 * Development adds `'unsafe-eval'` and a websocket for React Refresh; neither
 * ships.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${production ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  /* Development: React Refresh's websocket, from whichever host the page
     was opened on — localhost, or the machine's LAN address from a phone. */
  `connect-src 'self'${production ? "" : " ws:"}`,
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  ...(production ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  /* The app is never framed. Belt and braces with frame-ancestors above. */
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  /* Send the origin only, and only to same-security destinations. */
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  /*
   * The interview simulator uses the microphone; nothing else needs a device.
   * Everything not listed is denied.
   */
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), payment=(), usb=(), microphone=(self)" },
  ...(production
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]
    : []),
];

const nextConfig: NextConfig = {
  // pdf-parse and mammoth are CommonJS document parsers that must run in the
  // Node runtime rather than be bundled by Turbopack.
  serverExternalPackages: ["pdf-parse", "mammoth"],
  typedRoutes: false,
  /*
   * Development only: let a phone on the same network load the dev server.
   *
   * Next blocks requests for dev-only assets from any origin but the one the
   * server was started on, so `http://192.168.x.x:3010` opened on a phone
   * gets the page and then a 403 on every chunk. These are the three private
   * ranges (RFC 1918, label wildcards); the option has no effect in a
   * production build.
   */
  allowedDevOrigins: ["10.*.*.*", "172.*.*.*", "192.168.*.*"],
  /* Nothing here identifies the framework to a scanner for free. */
  poweredByHeader: false,
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;
