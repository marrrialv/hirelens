import { NextResponse } from "next/server";
import { exchangeDeviceCode } from "@/lib/db/store";
import {
  bearerToken,
  corsHeaders,
  originAllowed,
} from "@/lib/integrations/extension";
import { callerAddress, consume, retryMessage } from "@/lib/auth/rate-limit";
import { userForDeviceToken } from "@/lib/db/store";

/**
 * Trade a one-time consent code for a device token.
 *
 * ## Why there is an exchange at all
 *
 * `chrome.identity.launchWebAuthFlow` hands the extension the full redirect
 * URL, so the simplest design puts the token straight in that URL's fragment
 * and is done. It is also the design where a long-lived credential travels
 * through a browser navigation — which lands in the profile's history, in any
 * enterprise proxy on the path, and in whatever the referrer policy leaks.
 *
 * So the redirect carries a code that is single-use, expires in five minutes,
 * and is worth nothing on its own. The token comes back over a POST that
 * nothing logs. This is the OAuth authorization-code shape, and it is here for
 * the same reason OAuth uses it.
 *
 * ## GET, for the extension to check itself
 *
 * The popup needs to know whether its stored token still works — a user may
 * have revoked the device from Settings, and an extension that keeps saying
 * "connected" after that is lying to them. A GET with the bearer answers it.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function cors(request: Request): Record<string, string> {
  const origin = request.headers.get("origin");
  return origin && originAllowed(origin) ? corsHeaders(origin) : {};
}

export async function OPTIONS(request: Request) {
  const headers = cors(request);
  if (!Object.keys(headers).length) {
    return new NextResponse(null, { status: 403 });
  }
  return new NextResponse(null, { status: 204, headers });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (!originAllowed(origin)) {
    return NextResponse.json(
      {
        error: "This extension is not recognised.",
        hint: "Set EXTENSION_IDS on the server to the extension's id.",
      },
      { status: 403 },
    );
  }
  const headers = corsHeaders(origin!);

  const rate = await consume("extensionExchange", await callerAddress());
  if (!rate.ok) {
    return NextResponse.json(
      { error: "Too many attempts.", hint: retryMessage(rate.retryAfter) },
      { status: 429, headers },
    );
  }

  let code = "";
  try {
    const body = (await request.json()) as { code?: unknown };
    code = typeof body.code === "string" ? body.code : "";
  } catch {
    return NextResponse.json(
      { error: "Expected a JSON body." },
      { status: 400, headers },
    );
  }

  const result = await exchangeDeviceCode(code);
  if (!result) {
    /*
     * One message for every failure — unknown, expired, already used, revoked.
     * Distinguishing them would tell an attacker which codes exist.
     */
    return NextResponse.json(
      {
        error: "That connection link is no longer valid.",
        hint: "Open the extension and connect again.",
      },
      { status: 400, headers },
    );
  }

  return NextResponse.json(
    {
      token: result.token,
      device: { id: result.device.id, label: result.device.label },
    },
    { status: 200, headers },
  );
}

/** Is this token still good? Used by the popup to show honest state. */
export async function GET(request: Request) {
  const origin = request.headers.get("origin");
  if (!originAllowed(origin)) {
    return new NextResponse(null, { status: 403 });
  }
  const headers = corsHeaders(origin!);

  const session = await userForDeviceToken(bearerToken(request));
  if (!session) {
    return NextResponse.json({ connected: false }, { status: 401, headers });
  }

  return NextResponse.json(
    {
      connected: true,
      email: session.user.email,
      device: { id: session.device.id, label: session.device.label },
    },
    { status: 200, headers },
  );
}
