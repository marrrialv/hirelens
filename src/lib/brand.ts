/**
 * Brand configuration.
 *
 * The working name is expected to change, so it lives in exactly one place.
 * Nothing else in the codebase hard-codes "HireLens".
 */
export const BRAND = {
  name: "HireLens",
  tagline: "Find out what your CV is missing.",
  description:
    "Paste a job and your CV. We tell you how well you match, what is missing, and what to change before you send it.",
  eyebrow: "For people applying for jobs",
  /**
   * The address people write to — for support, for Pro access while billing is
   * being connected, and for the data requests the privacy policy promises to
   * honour.
   *
   * **This must be an address you actually read before launch.** A privacy
   * policy naming a mailbox nobody monitors is worse than no policy: it is a
   * published commitment you are not meeting. Set `NEXT_PUBLIC_SUPPORT_EMAIL`.
   */
  supportEmail: supportEmail(),
} as const;

/**
 * Fails closed in production, the same way `SESSION_SECRET` and
 * `NEXT_PUBLIC_SITE_URL` do. The default is a domain nobody here owns; shipped
 * to production it would print an unmonitored address on the contact page,
 * in the privacy policy's data-request paragraph, and in the reset email's
 * footer — three published commitments to a mailbox that does not exist.
 * A build that stops and names the variable is the better outcome.
 */
function supportEmail(): string {
  const configured = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "NEXT_PUBLIC_SUPPORT_EMAIL must be set in the build environment for a production build (a mailbox you read; it is printed on the contact page and in the privacy policy).",
    );
  }
  return "hello@hirelens.app";
}
