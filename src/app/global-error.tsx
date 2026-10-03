"use client";

import * as React from "react";

/**
 * The boundary of last resort.
 *
 * `app/error.tsx` catches everything thrown *inside* the root layout's children.
 * It cannot catch the root layout itself — if that fails, React unmounts the
 * whole tree and Next renders its own built-in page, which in production is a
 * bare "Application error: a client-side exception has occurred" on white. That
 * was the one failure in this product that still showed a stranger a technical
 * string with no way forward.
 *
 * This file replaces it, and comes with two constraints that shape everything
 * below: it must render its own `<html>` and `<body>`, because the layout that
 * normally provides them is the thing that broke, and it cannot rely on the
 * stylesheet having loaded for the same reason. So the styles are inline, the
 * palette is written out in longhand, and there are no imports — not the button
 * component, not the design tokens, not the fonts.
 *
 * Deliberately plain. A page whose job is to be trustworthy when the rest of the
 * app has fallen over should not itself depend on much.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error("[hirelens] root layout failed:", error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
          backgroundColor: "#faf9f7",
          color: "#1a1a1a",
          fontFamily:
            "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
          lineHeight: 1.6,
        }}
      >
        <main style={{ maxWidth: "34rem" }}>
          <p
            style={{
              margin: 0,
              fontSize: "0.8125rem",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "#6b6862",
            }}
          >
            HireLens
          </p>

          <h1
            style={{
              margin: "0.75rem 0 0",
              fontSize: "1.75rem",
              lineHeight: 1.25,
              fontWeight: 600,
              letterSpacing: "-0.02em",
            }}
          >
            The app failed to start.
          </h1>

          <p style={{ margin: "1rem 0 0", color: "#4a4741" }}>
            This is a fault on our side, not a problem with your account. Your
            CV, your applications and every analysis you have run are stored on
            our servers and are untouched by this.
          </p>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "0.75rem",
              marginTop: "1.75rem",
            }}
          >
            <button
              type="button"
              onClick={reset}
              style={{
                cursor: "pointer",
                borderRadius: "0.5rem",
                border: "1px solid #1a1a1a",
                backgroundColor: "#1a1a1a",
                color: "#ffffff",
                padding: "0.625rem 1.125rem",
                font: "inherit",
                fontWeight: 600,
              }}
            >
              Reload the app
            </button>

            {/*
              A plain anchor, not `next/link`. Client-side navigation runs
              through the router that has just failed; a full document request
              is the one thing certain to still work.
            */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- the root layout is what failed, so next/link and the router are not trusted here */}
            <a
              href="/"
              style={{
                borderRadius: "0.5rem",
                border: "1px solid #d9d5cd",
                backgroundColor: "#ffffff",
                color: "#1a1a1a",
                padding: "0.625rem 1.125rem",
                fontWeight: 600,
                textDecoration: "none",
              }}
            >
              Go to the home page
            </a>
          </div>

          {error.digest ? (
            <p
              style={{
                margin: "1.75rem 0 0",
                fontSize: "0.8125rem",
                color: "#8a867e",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              Reference {error.digest}
            </p>
          ) : null}
        </main>
      </body>
    </html>
  );
}
