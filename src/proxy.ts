import { NextResponse } from "next/server";

export function proxy(request: Request) {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return NextResponse.next();
  const origin = request.headers.get("origin");
  const expectedOrigin = new URL(process.env.BETTER_AUTH_URL || request.url).origin;
  if (request.headers.get("sec-fetch-site") === "cross-site" || (origin !== null && origin !== expectedOrigin)) {
    return Response.json({ error: "Submit this request from the clinic website." }, {
      status: 403, headers: { "Cache-Control": "no-store" },
    });
  }
  return NextResponse.next();
}

export const config = { matcher: "/api/:path*" };
