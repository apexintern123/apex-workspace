import { NextResponse, type NextRequest } from "next/server";

/**
 * CSRF guard for every API route that changes data.
 * Browsers always send an Origin header on cross-site POSTs, so a request whose
 * Origin host differs from the Host it was sent to is refused. Requests with no
 * Origin (curl, server to server) are allowed: they carry no browser cookies of a victim.
 */
export function middleware(req: NextRequest) {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return NextResponse.next();

  const origin = req.headers.get("origin");
  if (origin) {
    let originHost = "";
    try {
      originHost = new URL(origin).host;
    } catch {
      /* invalid origin falls through to refusal */
    }
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    if (!originHost || originHost !== host) {
      return NextResponse.json({ error: "Request blocked: it came from another website." }, { status: 403 });
    }
  }
  return NextResponse.next();
}

export const config = { matcher: "/api/:path*" };
