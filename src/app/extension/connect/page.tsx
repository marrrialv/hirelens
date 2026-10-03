import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Check, ShieldCheck, X } from "lucide-react";
import { currentUser } from "@/lib/auth/session";
import { allowedOrigins, redirectAllowed } from "@/lib/integrations/extension";
import { Button } from "@/components/ui/button";
import { approveDevice, declineDevice } from "./actions";

export const metadata: Metadata = {
  title: "Connect the extension",
  robots: { index: false, follow: false },
};

/**
 * The consent screen the extension opens.
 *
 * Shown in the small window `chrome.identity.launchWebAuthFlow` creates, so it
 * deliberately sits outside the `(app)` group: no nav, no sidebar, nothing to
 * navigate to. The only two outcomes are the two buttons.
 *
 * ## Saying what is actually being granted
 *
 * A consent screen that says "allow access to your account" teaches people to
 * click through consent screens. This one lists the three things that become
 * true, in the order they matter, and — more usefully — the two that do not.
 * "It cannot read pages on its own" is the sentence that makes the permission
 * model legible, and it is true because of `activeTab`, not because we promise
 * it.
 */
export default async function ConnectExtensionPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const first = (key: string): string =>
    Array.isArray(params[key]) ? (params[key][0] ?? "") : ((params[key] as string) ?? "");

  const redirectUri = first("redirect_uri");
  const state = first("state");
  const error = first("error");

  const user = await currentUser();
  if (!user) {
    const back = `/extension/connect?redirect_uri=${encodeURIComponent(redirectUri)}&state=${encodeURIComponent(state)}`;
    redirect(`/signin?next=${encodeURIComponent(back)}`);
  }

  const configured = allowedOrigins().length > 0;
  const valid = redirectAllowed(redirectUri);

  return (
    <main id="main" className="flex min-h-screen items-center justify-center px-5 py-10">
      <div className="w-full max-w-md">
        <div className="glass glass-deep rounded-2xl p-7 sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-full bg-accent/10 text-accent">
              <ShieldCheck className="size-4.5" aria-hidden />
            </span>
            <div className="min-w-0">
              <h1 className="display text-h3 text-ink-strong">Connect your browser</h1>
              <p className="truncate text-caption text-ink-subtle">{user.email}</p>
            </div>
          </div>

          {!configured ? (
            <Problem
              title="The extension isn't set up on this server."
              detail="EXTENSION_IDS is empty, so no extension is recognised yet. Add the extension's id to the environment and reload."
            />
          ) : !valid ? (
            <Problem
              title={
                error === "bad_redirect"
                  ? "That connection request couldn't be verified."
                  : "This page was opened incorrectly."
              }
              detail="Open it from the HireLens extension rather than by following a link. If you did use the extension, its id may not be in EXTENSION_IDS on this server."
            />
          ) : (
            <>
              <p className="mt-6 text-body leading-relaxed text-ink">
                The HireLens extension is asking to send job pages to this
                account.
              </p>

              <ul className="mt-5 space-y-2.5">
                <Grant>Send the job page you&rsquo;re viewing when you click the button</Grant>
                <Grant>Add it to your inbox, ready to analyse</Grant>
                <Grant>Stay connected until you disconnect it in Settings</Grant>
              </ul>

              {/*
                The limits matter more than the grants. Someone who understands
                that this cannot read pages on its own has understood the whole
                permission model.
              */}
              <div className="mt-5 rounded-xl bg-raised/70 px-4 py-3.5">
                <p className="text-caption font-semibold text-ink-strong">
                  What it can&rsquo;t do
                </p>
                <ul className="mt-2 space-y-1.5">
                  <Limit>Read any page on its own — only when you click</Limit>
                  <Limit>See your other tabs, history or passwords</Limit>
                  <Limit>Run an analysis, or spend an analysis from your plan</Limit>
                </ul>
              </div>

              <div className="mt-7 flex flex-wrap gap-3">
                <form action={approveDevice} className="contents">
                  <input type="hidden" name="redirect_uri" value={redirectUri} />
                  <input type="hidden" name="state" value={state} />
                  <Button type="submit" size="lg">
                    Connect
                  </Button>
                </form>
                <form action={declineDevice} className="contents">
                  <input type="hidden" name="redirect_uri" value={redirectUri} />
                  <input type="hidden" name="state" value={state} />
                  <Button type="submit" size="lg" variant="outline">
                    Cancel
                  </Button>
                </form>
              </div>
            </>
          )}
        </div>

        <p className="mt-4 px-1 text-caption leading-relaxed text-ink-subtle">
          You can disconnect this browser at any time from Settings. Disconnecting
          takes effect immediately.
        </p>
      </div>
    </main>
  );
}

function Grant({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2.5">
      <Check className="mt-0.5 size-4 shrink-0 text-positive" aria-hidden />
      <span className="text-body leading-relaxed text-ink">{children}</span>
    </li>
  );
}

function Limit({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2.5">
      <X className="mt-0.5 size-3.5 shrink-0 text-ink-subtle" aria-hidden />
      <span className="text-caption leading-relaxed text-ink-muted">{children}</span>
    </li>
  );
}

function Problem({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="mt-6 rounded-xl bg-caution-soft px-4 py-3.5">
      <p className="text-body text-ink-strong">{title}</p>
      <p className="mt-1 text-caption leading-relaxed text-ink-muted">{detail}</p>
    </div>
  );
}
