"use client";

import * as React from "react";
import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { AlertCircle, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Note } from "@/components/ui/primitives";
import type { AuthState } from "@/app/(auth)/actions";

type Action = (state: AuthState, formData: FormData) => Promise<AuthState>;

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="w-full" disabled={pending}>
      {pending ? "One moment…" : label}
    </Button>
  );
}

/**
 * Google sign-in.
 *
 * Rendered disabled with an explicit reason rather than as a button that
 * silently fails. Wiring it up is a matter of configuring the OAuth client —
 * pretending it works when it isn't configured would be worse than saying so.
 */
function GoogleButton({ configured }: { configured: boolean }) {
  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="secondary"
        size="lg"
        className="w-full"
        disabled={!configured}
        title={configured ? undefined : "Google sign-in is not configured on this deployment"}
      >
        <GoogleMark />
        Continue with Google
      </Button>
      {!configured ? (
        <p className="flex items-start gap-1.5 text-caption text-ink-subtle">
          <Info className="mt-0.5 size-3 shrink-0" />
          Google sign-in needs an OAuth client ID. Use email and password for now.
        </p>
      ) : null}
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 18 18" className="size-4" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 01-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.83.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 009 18z"
      />
      <path
        fill="#FBBC05"
        d="M3.97 10.72a5.4 5.4 0 010-3.44V4.95H.96a9 9 0 000 8.1l3.01-2.33z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.9 11.43 0 9 0A9 9 0 00.96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z"
      />
    </svg>
  );
}

export function AuthForm({
  mode,
  action,
  googleConfigured,
  demoHint,
}: {
  mode: "signin" | "signup";
  action: Action;
  googleConfigured: boolean;
  demoHint?: { email: string; password: string };
}) {
  const [state, formAction] = useActionState<AuthState, FormData>(action, {
    error: null,
  });

  const isSignUp = mode === "signup";

  return (
    <div>
      <h1 className="display text-h1 text-ink-strong">
        {isSignUp ? "Create your account" : "Sign in"}
      </h1>
      <p className="mt-1.5 text-body text-ink-muted">
        {isSignUp
          ? "One analysis is free. No card required."
          : "Pick up where you left off."}
      </p>

      <div className="mt-7 space-y-4">
        <GoogleButton configured={googleConfigured} />

        <div className="flex items-center gap-3">
          <div className="h-px flex-1 bg-line" />
          <span className="text-caption text-ink-subtle">or</span>
          <div className="h-px flex-1 bg-line" />
        </div>

        <form action={formAction} className="space-y-4">
          {isSignUp ? (
            <Field label="Name" htmlFor="name" error={state.field === "name" ? state.error : null}>
              <Input
                id="name"
                name="name"
                autoComplete="name"
                required
                placeholder="Alex Morgan"
              />
            </Field>
          ) : null}

          <Field
            label="Email"
            htmlFor="email"
            error={state.field === "email" ? state.error : null}
          >
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
            />
          </Field>

          <Field
            label="Password"
            htmlFor="password"
            hint={isSignUp ? "At least 10 characters, with a number." : undefined}
            error={state.field === "password" ? state.error : null}
          >
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete={isSignUp ? "new-password" : "current-password"}
              required
            />
          </Field>

          {state.error && !state.field ? (
            <p className="flex items-start gap-1.5 text-body text-negative">
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
              {state.error}
            </p>
          ) : null}

          <Submit label={isSignUp ? "Create account" : "Sign in"} />
        </form>
      </div>

      <p className="mt-6 text-center text-body text-ink-muted">
        {isSignUp ? "Already have an account? " : "Don't have an account? "}
        <Link
          href={isSignUp ? "/signin" : "/signup"}
          className="text-accent underline-offset-4 hover:underline"
        >
          {isSignUp ? "Sign in" : "Create one"}
        </Link>
      </p>

      {demoHint ? (
        <Note className="mt-6" title="Demo account">
          <p className="text-caption leading-relaxed">
            Sign in as{" "}
            <code className="rounded bg-sunken px-1 py-0.5 font-mono text-meta text-ink">
              {demoHint.email}
            </code>{" "}
            with{" "}
            <code className="rounded bg-sunken px-1 py-0.5 font-mono text-meta text-ink">
              {demoHint.password}
            </code>{" "}
            to explore a populated account.
          </p>
        </Note>
      ) : null}
    </div>
  );
}
