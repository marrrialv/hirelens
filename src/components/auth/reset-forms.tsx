"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Note } from "@/components/ui/primitives";
import { TextReveal } from "@/components/motion/text-reveal";
import type {
  RequestState,
  ResetState,
} from "@/app/(auth)/reset-actions";

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="w-full" disabled={pending}>
      {pending ? "One moment…" : label}
    </Button>
  );
}

/** Step one: ask for the link. */
export function ForgotForm({
  action,
  supportEmail,
}: {
  action: (state: RequestState, formData: FormData) => Promise<RequestState>;
  supportEmail: string;
}) {
  const [state, formAction] = useActionState<RequestState, FormData>(action, {
    sent: false,
    error: null,
  });

  if (state.sent) {
    return (
      <div>
        <h1 className="display text-h1 text-ink-strong"><TextReveal text="Check your email" /></h1>
        {/*
          Deliberately the same message whether or not the address has an
          account. Saying "no account found" would turn this form into a way of
          testing which addresses are registered.
        */}
        <p className="mt-3 text-lead leading-relaxed text-ink-muted">
          If that address has an account, a reset link is on its way. It works
          for one hour, and once.
        </p>

        {state.undeliverable ? (
          <Note className="mt-6" tone="caution" icon={<Info className="size-4" />} title="Email isn't switched on yet">
            <p className="leading-relaxed">
              This deployment has no mail provider configured, so the link was
              written to the server log rather than sent. Write to{" "}
              <a
                href={`mailto:${supportEmail}`}
                className="text-accent underline-offset-4 hover:underline"
              >
                {supportEmail}
              </a>{" "}
              and we&rsquo;ll get you back in.
            </p>
          </Note>
        ) : null}

        <p className="mt-6 text-body text-ink-muted">
          <Link href="/signin" className="text-accent underline-offset-4 hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div>
      <h1 className="display text-h1 text-ink-strong"><TextReveal text="Reset your password" /></h1>
      <p className="mt-1.5 text-body text-ink-muted">
        We&rsquo;ll email you a link to choose a new one.
      </p>

      <form action={formAction} className="mt-7 space-y-4">
        <Field label="Email" htmlFor="email">
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@example.com"
          />
        </Field>

        {state.error ? (
          <p className="flex items-start gap-1.5 text-body text-negative">
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
            {state.error}
          </p>
        ) : null}

        <Submit label="Send the link" />
      </form>

      <p className="mt-6 text-center text-body text-ink-muted">
        Remembered it?{" "}
        <Link href="/signin" className="text-accent underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}

/** Step two: choose the new password. */
export function ResetForm({
  action,
  token,
}: {
  action: (state: ResetState, formData: FormData) => Promise<ResetState>;
  token: string;
}) {
  const [state, formAction] = useActionState<ResetState, FormData>(action, { error: null });

  return (
    <div>
      <h1 className="display text-h1 text-ink-strong"><TextReveal text="Choose a new password" /></h1>
      <p className="mt-1.5 flex items-start gap-1.5 text-body text-ink-muted">
        <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-positive" />
        Your link checked out. Pick something you haven&rsquo;t used elsewhere.
      </p>

      <form action={formAction} className="mt-7 space-y-4">
        <input type="hidden" name="token" value={token} />

        <Field
          label="New password"
          htmlFor="password"
          hint="At least 10 characters, with a number."
        >
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
          />
        </Field>

        {state.error ? (
          <p className="flex items-start gap-1.5 text-body text-negative">
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
            {state.error}
          </p>
        ) : null}

        <Submit label="Set the new password" />
      </form>
    </div>
  );
}
