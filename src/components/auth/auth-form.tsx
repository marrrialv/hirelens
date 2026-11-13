"use client";

import * as React from "react";
import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Note } from "@/components/ui/primitives";
import type { AuthState } from "@/app/(auth)/actions";
import { TextReveal } from "@/components/motion/text-reveal";

type Action = (state: AuthState, formData: FormData) => Promise<AuthState>;

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="w-full" disabled={pending}>
      {pending ? "One moment…" : label}
    </Button>
  );
}

export function AuthForm({
  mode,
  action,
  demoHint,
  next,
}: {
  mode: "signin" | "signup";
  action: Action;
  demoHint?: { email: string; password: string };
  /** Where to land after signing in. Validated server-side; see `safeNext`. */
  next?: string;
}) {
  const [state, formAction] = useActionState<AuthState, FormData>(action, {
    error: null,
  });

  const isSignUp = mode === "signup";

  return (
    <div>
      <h1 className="display-lg text-h1 text-ink-strong">
        <TextReveal text={isSignUp ? "Start free." : "Welcome back."} />
      </h1>
      <p className="mt-2 text-body leading-relaxed text-ink-muted">
        {isSignUp
          ? "One analysis a month, no card. Your whole search, one calm place."
          : "Pick up where you left off."}
      </p>

      {/*
        Google sign-in used to sit here, disabled, above an "or" divider.

        There is no OAuth route, callback or token exchange anywhere in this
        codebase, so the button could never do anything — and it occupied the
        most prominent position on both auth screens. A disabled control in the
        primary slot reads as a broken product rather than a deferred feature,
        and setting GOOGLE_CLIENT_ID would have *enabled* a button that still
        went nowhere. Removed until it is actually implemented.
      */}
      <div className="mt-7 space-y-4">
        <form action={formAction} className="space-y-4">
          {/*
            Carries the page an expired session interrupted, so signing in
            again returns there instead of dropping the user on the dashboard
            wondering what happened to what they were reading.
          */}
          {next ? <input type="hidden" name="next" value={next} /> : null}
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

          {/*
            Only on sign-in. Offering a reset to someone who is creating an
            account is noise, and it is the moment they are least likely to
            need it.
          */}
          {!isSignUp ? (
            <p className="text-right">
              <Link
                href="/forgot"
                className="focus-ring rounded text-caption text-ink-muted underline-offset-4 hover:text-ink hover:underline"
              >
                Forgot your password?
              </Link>
            </p>
          ) : null}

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
