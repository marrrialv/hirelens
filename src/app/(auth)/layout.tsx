import Link from "next/link";
import { MinimalHeader } from "@/components/marketing/chrome";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <MinimalHeader
        action={
          <Link
            href="/"
            className="focus-ring rounded text-body text-ink-muted transition-colors hover:text-ink"
          >
            Back to site
          </Link>
        }
      />

      <main className="flex flex-1 items-center justify-center px-6 py-14">
        <div className="w-full max-w-[380px]">{children}</div>
      </main>

      <footer className="border-t border-line py-5">
        {/*
          The policy links belong here, not only in the marketing footer. This
          is the screen where someone hands over a CV, and it is the last point
          at which "what happens to this?" is a question they can still act on.
        */}
        <p className="container text-center text-caption text-ink-subtle">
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
