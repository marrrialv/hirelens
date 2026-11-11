import { redirect } from "next/navigation";

/**
 * The dashboard is gone. Home is your CV.
 *
 * This address used to open a page of cards — next move, four figures, a
 * queue, a list — which was the product describing its own objects. The
 * app is organised around the reader's CV now, with each job as a lens
 * laid over it, so "home" is `/cv`.
 *
 * It redirects rather than disappearing because this path is everywhere:
 * sign-in, sign-up, onboarding, password reset, the error pages, the
 * command palette and anything a person has bookmarked all land here.
 * One redirect moves every one of them at once, and nothing has to be
 * found and re-pointed by hand.
 */
export default function DashboardPage() {
  redirect("/home");
}
