import { ImageResponse } from "next/og";
import { logoDataUri, BRAND_BLUE } from "@/components/brand/logo";

/**
 * The favicon: the mark, white, in its blue tile.
 *
 * The tile rather than the bare mark, because a tab strip is an unknown
 * ground — a blue-on-transparent glyph disappears against dark browser
 * chrome, and this is the same lockup as the Instagram avatar, so the
 * product is recognisable in both places at once.
 *
 * Generated rather than a file in /public so it follows the paths in
 * `components/brand/logo` and can never drift from the mark in the nav.
 */

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: BRAND_BLUE,
          borderRadius: 14,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoDataUri("#FFFFFF")} width={40} height={40} alt="" />
      </div>
    ),
    { ...size },
  );
}
