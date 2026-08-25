import "server-only";
import { BRAND } from "@/lib/brand";

/**
 * Sending email.
 *
 * The product has never sent an email. Password reset is the first thing that
 * genuinely needs one, so this is the seam: one function, one provider behind
 * it, and a development mode that prints to the server log.
 *
 * ## Why it does not fail loudly when unconfigured
 *
 * A reset request must not reveal whether an address is registered, and it must
 * not appear to fail when the fault is ours. With no provider configured the
 * link is written to the server log, which means a deployment without email is
 * still *operable*: someone writes in, and the operator finds their link. That
 * is a worse product than working email and a much better one than a reset
 * button that does nothing.
 *
 * `deliverable()` exists so the UI can tell the truth about which of those two
 * situations the user is in.
 */

export interface Mail {
  to: string;
  subject: string;
  /** Plain text. No HTML: nothing here needs it, and it renders everywhere. */
  body: string;
}

/** Is a provider configured on this deployment? */
export function deliverable(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

export interface SendResult {
  delivered: boolean;
  /** Set when delivery was attempted and failed, for the server log only. */
  error?: string;
}

/**
 * Send, or log.
 *
 * Never throws. A caller in an auth flow must not turn a mail failure into a
 * stack trace in front of someone who is already locked out of their account.
 */
export async function sendMail(mail: Mail): Promise<SendResult> {
  if (!deliverable()) {
    console.info(
      [
        "",
        "─".repeat(72),
        `[${BRAND.name}] EMAIL NOT CONFIGURED — message not sent.`,
        `To:      ${mail.to}`,
        `Subject: ${mail.subject}`,
        "",
        mail.body,
        "─".repeat(72),
        "",
      ].join("\n"),
    );
    return { delivered: false };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [mail.to],
        subject: mail.subject,
        text: mail.body,
      }),
      // Well under any route budget: a slow mail provider must not hold an
      // auth request open until it times out.
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error(`[hirelens] email provider returned ${response.status}: ${detail.slice(0, 300)}`);
      return { delivered: false, error: `provider returned ${response.status}` };
    }
    return { delivered: true };
  } catch (error) {
    console.error("[hirelens] could not reach the email provider:", error);
    return { delivered: false, error: "provider unreachable" };
  }
}

/** The absolute origin, for links that have to work in an email client. */
export function siteOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) return configured.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  return "http://localhost:3000";
}
