import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import { BRAND } from "@/lib/brand";
import { AmbientLayers } from "@/components/shell/ambient";

/**
 * Sign in, sign up and the password screens.
 *
 * These are the door into the app, so they wear the app: its palette, its
 * lavender ground, its gradient mark and its white card. They used to wear
 * the landing page's blue, so the step from "Sign in" to the dashboard was
 * the moment the product changed colour under you. The landing page keeps
 * its own look; the change of palette now happens on the way in, once.
 */
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="app-palette app-canvas flex min-h-screen flex-col">
      <AmbientLayers />
      <header className="mx-auto flex h-16 w-full max-w-[1180px] items-center justify-between px-4 sm:h-[72px] sm:px-6 lg:px-8">
        <Link
          href="/"
          className="focus-ring flex h-11 items-center gap-2.5 rounded-xl text-[1.25rem] font-semibold tracking-[-0.02em] text-ink-strong"
        >
          <LogoMark gradient className="logo-reveal size-6" />
          {BRAND.name}
        </Link>
        <Link
          href="/"
          className="focus-ring inline-flex h-10 items-center gap-1.5 rounded-full bg-surface/80 px-4 text-caption font-semibold text-ink-strong ring-1 ring-line backdrop-blur"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          Back to site
        </Link>
      </header>

      <main id="main" className="door-stage flex flex-1 items-center justify-center px-4 pb-14 pt-6 sm:px-6">
        <div className="app-card w-full max-w-[440px] rounded-[1.5rem] p-7 sm:p-9">{children}</div>
      </main>

      <footer className="py-5">
        {/*
          The policy links belong here, not only in the marketing footer. This
          is the screen where someone hands over a CV, and it is the last point
          at which "what happens to this?" is a question they can still act on.
        */}
        <p className="mx-auto max-w-[1180px] px-4 text-center text-caption text-ink-subtle sm:px-6">
          Your CV is used only to analyse the jobs you choose. You can delete it
          at any time from Settings. Read the{" "}
          <Link
            href="/privacy"
            className="focus-ring rounded text-ink-muted underline-offset-4 hover:text-ink hover:underline"
          >
            privacy policy
          </Link>{" "}
          and{" "}
          <Link
            href="/terms"
            className="focus-ring rounded text-ink-muted underline-offset-4 hover:text-ink hover:underline"
          >
            terms
          </Link>
          .
        </p>
      </footer>
    </div>
  );
}
