import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/brand";
import { logoDataUri, BRAND_BLUE } from "@/components/brand/logo";

/**
 * The card a shared link shows.
 *
 * Generated at request time from the brand copy, so it can never drift from
 * the page title the way a static PNG in /public does the week after a
 * rename. Drawn in the product's own register: the off-white ground, one blue,
 * the tagline set large, and a small worked-example figure so the card says
 * what the product *produces* rather than what it is called.
 *
 * `next/og` renders with Satori, which understands a subset of CSS — flex
 * layout, no grid — and needs every text node inside an element with an
 * explicit `display: flex`. That is why the markup below is more nested than
 * it would be in the browser.
 */

export const alt = `${BRAND.name} — ${BRAND.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "linear-gradient(180deg, #F5F6F8 0%, #FFFFFF 100%)",
          color: "#15171C",
          fontFamily: "Inter, -apple-system, Segoe UI, Roboto, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          {/* The mark in its tile — the same lockup as the favicon and the
              avatar, so a shared link is recognisably the same product. */}
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 10,
              background: BRAND_BLUE,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logoDataUri("#FFFFFF")} width={27} height={27} alt="" />
          </div>
          <div style={{ display: "flex", fontSize: 30, fontWeight: 600, letterSpacing: -0.5 }}>
            {BRAND.name}
          </div>
          <div style={{ display: "flex", fontSize: 24, color: "#6B7280", marginLeft: 6 }}>
            {BRAND.eyebrow}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div
            style={{
              display: "flex",
              fontSize: 84,
              fontWeight: 700,
              letterSpacing: -3,
              lineHeight: 1.02,
              maxWidth: 920,
            }}
          >
            {BRAND.tagline}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 30,
              lineHeight: 1.35,
              color: "#3A3F4A",
              maxWidth: 900,
            }}
          >
            {BRAND.description}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "flex-end", gap: 40 }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
            <div style={{ display: "flex", fontSize: 96, fontWeight: 700, letterSpacing: -4, lineHeight: 1 }}>
              71
            </div>
            <div style={{ display: "flex", fontSize: 30, color: "#6B7280" }}>/100</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, paddingBottom: 10 }}>
            <div style={{ display: "flex", fontSize: 24, color: "#3A3F4A" }}>
              Deterministic scoring — no model writes the number
            </div>
            <div style={{ display: "flex", width: 520, height: 10, borderRadius: 999, background: "#E4E7EC" }}>
              <div style={{ display: "flex", width: 369, height: 10, borderRadius: 999, background: BRAND_BLUE }} />
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
