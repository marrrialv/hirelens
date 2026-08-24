import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { BRAND } from "@/lib/brand";
import { ThemeProvider, ThemeScript } from "@/components/theme/theme-provider";
import { ToastProvider } from "@/components/ui/toast";
import "./globals.css";

/**
 * SF Pro where it exists, Inter everywhere else.
 *
 * Apple's interfaces are San Francisco, and on a Mac or an iPhone the system
 * already has it — `-apple-system` resolves to SF Pro Text and SF Pro Display
 * with the optical size switch built in, which is the thing no webfont can
 * reproduce. Serving a copy would also be a licence problem, and would give a
 * *worse* result than the local one on the machines that matter most here.
 *
 * The stack in `globals.css` puts the system face first and falls through to
 * Inter, which is loaded below and is the closest widely-available grotesque to
 * SF: same skeleton, same near-vertical terminals, similar x-height. On Windows
 * and Android that is what renders, and the scale in `tailwind.config.ts` — the
 * optical tracking curve especially — is what carries the character across.
 *
 * The variable font matters: the scale asks for 400, 500 and 600, and a
 * three-weight static load would be three files.
 */
const sans = Inter({
  subsets: ["latin"],
  variable: "--font-fallback",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: `${BRAND.name} — ${BRAND.tagline}`,
    template: `%s · ${BRAND.name}`,
  },
  description: BRAND.description,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    // suppressHydrationWarning: ThemeScript sets the `dark` class before React
    // hydrates, so the server and client markup legitimately differ here.
    <html
      lang="en"
      className={sans.variable}
      suppressHydrationWarning
    >
      <head>
        <ThemeScript />
        {/*
          Scroll reveals render their hidden state server-side, so without
          JavaScript they would never resolve and the page would be a column of
          invisible sections. This makes the content readable regardless.
        */}
        <noscript>
          <style>{`[data-reveal]{opacity:1!important;transform:none!important;}`}</style>
        </noscript>
      </head>
      <body>
        <ThemeProvider>
          <ToastProvider>{children}</ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
