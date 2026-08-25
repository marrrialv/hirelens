import type { Metadata } from "next";
import Link from "next/link";
import { ResetForm } from "@/components/auth/reset-forms";
import { completePasswordReset } from "../reset-actions";
import { findUserById } from "@/lib/db/store";
import { userIdFromToken, verifyResetToken } from "@/lib/auth/reset";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Choose a new password" };

/**
 * The reset form.
 *
 * The token is checked here as well as in the action, so someone arriving with
 * a dead link is told immediately rather than after typing a password. The
 * action re-checks it regardless — this page is a courtesy, not the gate.
 */
export default async function ResetPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  const userId = token ? userIdFromToken(token) : null;
  const user = userId ? await findUserById(userId) : null;
  const state = token && user ? verifyResetToken(token, user) : "invalid";

  if (state !== "valid") {
    return (
      <div>
        <h1 className="display text-h1 text-ink-strong">
          {state === "expired" ? "That link has expired" : "That link isn't valid"}
        </h1>
        <p className="mt-3 text-lead leading-relaxed text-ink-muted">
          {state === "expired"
            ? "Reset links last an hour. Ask for a fresh one and it'll arrive in a moment."
            : "It may already have been used, or the password may have changed since it was sent. Either way, a new link will work."}
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/forgot">Send a new link</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/signin">Back to sign in</Link>
          </Button>
        </div>
      </div>
    );
  }

  return <ResetForm action={completePasswordReset} token={token!} />;
}
