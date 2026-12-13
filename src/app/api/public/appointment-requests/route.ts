import { boundedBody } from "@/server/http/bounded-body";
import { publicBookingOptions, publicRequestSchema, submitPublicRequest } from "@/server/scheduling/appointment-requests";
import { errorResponse } from "@/server/http/errors";

export const runtime = "nodejs";

export async function GET() {
  try {
    return Response.json(await publicBookingOptions(), { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}

export async function POST(request: Request) {
  try {
    const origin = request.headers.get("origin");
    const expectedOrigin = new URL(process.env.BETTER_AUTH_URL || request.url).origin;
    if (origin && origin !== expectedOrigin) return Response.json({ error: "Submit this form from the clinic website." }, { status: 403 });
    const text = await (await boundedBody(request, 8192)).text();
    const input = publicRequestSchema.parse(JSON.parse(text));
    const receipt = await submitPublicRequest(input);
    return Response.json({ receipt }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
