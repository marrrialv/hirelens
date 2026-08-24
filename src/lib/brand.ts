/**
 * Brand configuration.
 *
 * The working name is expected to change, so it lives in exactly one place.
 * Nothing else in the codebase hard-codes "HireLens".
 */
export const BRAND = {
  name: "HireLens",
  tagline: "Know where you stand.",
  description:
    "See how competitive you are for a specific job, what you're missing, and exactly what to improve before you apply.",
  eyebrow: "Job application intelligence",
  /**
   * The address people write to — for support, for Pro access while billing is
   * being connected, and for the data requests the privacy policy promises to
   * honour.
   *
   * **This must be an address you actually read before launch.** A privacy
   * policy naming a mailbox nobody monitors is worse than no policy: it is a
   * published commitment you are not meeting. Set `NEXT_PUBLIC_SUPPORT_EMAIL`.
   */
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "hello@hirelens.app",
} as const;
