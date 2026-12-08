"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { checkPasswordStrength, hashPassword } from "@/lib/auth/password";
import { createSession, destroySession } from "@/lib/auth/session";
import { createResetToken, userIdFromToken, verifyResetToken } from "@/lib/auth/reset";
import { callerAddress, consume, retryMessage } from "@/lib/auth/rate-limit";
import { findUserByEmail, findUserById, updateUser } from "@/lib/db/store";
import { deliverable, sendMail, siteOrigin } from "@/lib/email/send";
import { BRAND } from "@/lib/brand";

/**
 * Password reset.
 *
 * Someone who forgot their password previously had no route back into their
 * account at all — no reset, no email of any kind, and no support address. The
 * only outcome was permanent loss of their CV and every analysis they had run.
 */

export interface RequestState {
  /** Shown once a request has been accepted, whatever the outcome. */
  sent: boolean;
  error: string | null;
  /** True when no mail provider is configured, so the UI can say so. */
  undeliverable?: boolean;
}

const emailSchema = z.string().trim().toLowerCase().email();

export async function requestPasswordReset(
  _previous: RequestState,
  formData: FormData,
): Promise<RequestState> {
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) {
    return { sent: false, error: "Enter a valid email address." };
  }
  const email = parsed.data;

  /*
   * Limited on both the address and the caller.
   *
   * The address limit stops one mailbox being flooded by someone else; the
   * caller limit stops one client walking a list of addresses to find which are
   * registered by watching how long each request takes.
   */
  const [byAddress, byCaller] = await Promise.all([
    consume("passwordResetRequest", `email:${email}`),
    consume("passwordResetRequestCaller", `ip:${await callerAddress()}`),
  ]);
  if (!byAddress.ok || !byCaller.ok) {
    return {
      sent: false,
      error: `Too many reset requests. ${retryMessage(Math.max(byAddress.retryAfter, byCaller.retryAfter))}`,
    };
  }

  const user = await findUserByEmail(email);

  /*
   * The same answer either way.
   *
   * Telling an anonymous caller whether an address has an account turns this
   * form into a membership oracle — useful to anyone with a breached password
   * list. The work below only happens for a real account, but the response does
   * not vary.
   */
  if (user) {
    const token = createResetToken(user);
    const link = `${siteOrigin()}/reset?token=${encodeURIComponent(token)}`;
    await sendMail({
      to: user.email,
      subject: `Reset your ${BRAND.name} password`,
      body: [
        `Hello ${user.name.split(/\s+/)[0] ?? "there"},`,
        "",
        `Someone asked to reset the password for your ${BRAND.name} account.`,
        "Open this link within the next hour to choose a new one:",
        "",
        link,
        "",
        "If that wasn't you, nothing has changed and you can ignore this message.",
        "The link stops working once it has been used, or once the password changes.",
        "",
        `— ${BRAND.name}`,
      ].join("\n"),
    });
  }

  return { sent: true, error: null, undeliverable: !deliverable() };
}

export interface ResetState {
  error: string | null;
}

const resetSchema = z.object({
  token: z.string().min(10),
  password: z.string(),
});

export async function completePasswordReset(
  _previous: ResetState,
  formData: FormData,
): Promise<ResetState> {
  const parsed = resetSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: "That reset link is not valid. Request a new one." };
  }

  const limit = await consume("passwordResetSubmit", `ip:${await callerAddress()}`);
  if (!limit.ok) {
    return { error: `Too many attempts. ${retryMessage(limit.retryAfter)}` };
  }

  const strength = checkPasswordStrength(parsed.data.password);
  if (!strength.ok) return { error: strength.message };

  const userId = userIdFromToken(parsed.data.token);
  const user = userId ? await findUserById(userId) : null;
  if (!user) return { error: "That reset link is not valid. Request a new one." };

  const state = verifyResetToken(parsed.data.token, user);
  if (state === "expired") {
    return { error: "That reset link has expired. Request a new one." };
  }
  if (state !== "valid") {
    return { error: "That reset link is not valid. Request a new one." };
  }

  /*
   * Changing the hash is what makes the token single-use: the signature is
   * keyed on the old hash, so this link — and any other outstanding one —
   * stops verifying the moment this succeeds.
   */
  const updated = await updateUser(user.id, { passwordHash: await hashPassword(parsed.data.password) });
  if (!updated) return { error: "That reset link is not valid. Request a new one." };

  // Any session established before the reset belonged to whoever held the old
  // password. The new hash already ends every one of them, on every device
  // (session-token.ts); start a fresh one for the person who proved the mailbox.
  await destroySession();
  await createSession(updated);
  redirect(user.onboarded ? "/dashboard" : "/onboarding");
}
