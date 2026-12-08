import { NextResponse } from "next/server";
import { callerAddress, consume } from "@/lib/auth/rate-limit";
import { reportError } from "@/lib/observability";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Where the browser sends an uncaught error (see `instrumentation-client.ts`).
 *
 * Public by necessity — an error on the sign-in page has no session — so it is
 * strict about what it accepts: a small JSON body with a handful of string
 * fields, capped in size, metered per address. Anything else is a 204 with no
 * record, because an endpoint that can be made to write arbitrary lines into
 * the error log is itself a problem.
 */
const MAX_BODY = 4 * 1024;

export async function POST(request: Request) {
  const limit = await consume("clientError", `ip:${await callerAddress()}`);
  if (!limit.ok) return new NextResponse(null, { status: 429 });

  const raw = await request.text().catch(() => "");
  if (!raw || raw.length > MAX_BODY) return new NextResponse(null, { status: 204 });

  let body: { kind?: unknown; message?: unknown; name?: unknown; stack?: unknown; path?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return new NextResponse(null, { status: 204 });
  }
  if (typeof body?.message !== "string") return new NextResponse(null, { status: 204 });

  const str = (value: unknown, max: number) => (typeof value === "string" ? value.slice(0, max) : undefined);
  // A string, not a constructed Error: the stack that matters is the
  // browser's, which arrives in `frames`; a server-side `new Error` here would
  // log this handler's own frames as if they were the failure.
  reportError("client", body.message.slice(0, 500), {
    kind: str(body.kind, 40),
    name: str(body.name, 80),
    frames: str(body.stack, 1200),
    path: str(body.path, 200),
    userAgent: request.headers.get("user-agent")?.slice(0, 160),
  });
  return new NextResponse(null, { status: 204 });
}
