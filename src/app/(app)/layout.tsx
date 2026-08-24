import { redirect } from "next/navigation";
import { TopNav } from "@/components/app/top-nav";
import { requireUser, toPublicUser } from "@/lib/auth/session";
import { signOut } from "@/app/(auth)/actions";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();

  // Onboarding is a hard gate: the product cannot say anything useful without
  // a target role and a CV.
  if (!user.onboarded) redirect("/onboarding");

  return (
    <div className="flex min-h-screen flex-col">
      <TopNav user={toPublicUser(user)} signOutAction={signOut} />
      {/*
        The bar floats free of the document, so it reserves no space and the
        page has to leave room for it: a 16px top gap plus a 54px bubble on
        desktop, plus the second row of tabs on mobile, plus a clear band
        before content starts.
      */}
      <main className="flex-1 pb-24 pt-[132px] md:pt-[104px]">{children}</main>
    </div>
  );
}
