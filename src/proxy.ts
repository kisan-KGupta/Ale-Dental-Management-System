import { NextResponse } from "next/server";

export function proxy(request: Request) {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return NextResponse.next();
  const origin = request.headers.get("origin");
  const expectedOrigin = new URL(process.env.BETTER_AUTH_URL || request.url).origin;
  const pathname = new URL(request.url).pathname;
  // Cross-site iframe embeds (e.g. /embed/book) send sec-fetch-site=cross-site with a same-origin Origin header.
  const allowCrossSiteFetch = pathname === "/api/public/appointment-requests" && request.method === "POST";
  const blockedByFetchSite = !allowCrossSiteFetch && request.headers.get("sec-fetch-site") === "cross-site";
  if (blockedByFetchSite || (origin !== null && origin !== expectedOrigin)) {
    return Response.json({ error: "Submit this request from the clinic website." }, {
      status: 403, headers: { "Cache-Control": "no-store" },
    });
  }
  return NextResponse.next();
}

export const config = { matcher: "/api/:path*" };
