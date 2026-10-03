import "server-only";
import { BRAND } from "@/lib/brand";
import { reportError } from "@/lib/observability";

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
    /*
     * In production the body is never logged.
     *
     * The reset mail *is* a credential — its link signs the bearer in as the
     * account holder — and a log line is retained, searched and shared in ways
     * a mailbox is not. Locally the printed body is how the flow is tested;
     * in production an unconfigured provider is an incident to report, and
     * the reset page already tells the person the mail could not be sent.
     */
    if (process.env.NODE_ENV === "production") {
      reportError("email", new Error("Email provider not configured; message not sent"), {
        subject: mail.subject,
      });
      return { delivered: false };
    }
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
      reportError("email", new Error(`email provider returned ${response.status}`), { status: response.status, detail: detail.slice(0, 200) });
      return { delivered: false, error: `provider returned ${response.status}` };
    }
    return { delivered: true };
  } catch (error) {
    reportError("email", error, { where: "send" });
    return { delivered: false, error: "provider unreachable" };
  }
}

/** Re-exported so existing callers keep working; the resolver lives in `lib/site`. */
export { siteOrigin } from "@/lib/site";
