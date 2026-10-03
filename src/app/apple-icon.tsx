import { ImageResponse } from "next/og";
import { logoDataUri, BRAND_BLUE } from "@/components/brand/logo";

/**
 * The home-screen icon, for when the app is saved to an iPhone.
 *
 * iOS rounds the square itself and drops any transparency onto black, so
 * this fills edge to edge in the brand blue — the same lockup as the
 * favicon and the Instagram avatar, at the 180px Apple asks for.
 */

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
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
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoDataUri("#FFFFFF")} width={106} height={106} alt="" />
      </div>
    ),
    { ...size },
  );
}
