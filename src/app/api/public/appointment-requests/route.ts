import { publicRequestSchema, submitPublicRequest } from "@/server/scheduling/appointment-requests";
import { errorResponse } from "@/server/http/errors";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const origin = request.headers.get("origin");
    const expectedOrigin = new URL(process.env.BETTER_AUTH_URL || request.url).origin;
    if (origin && origin !== expectedOrigin) return Response.json({ error: "Submit this form from the clinic website." }, { status: 403 });
    if (Number(request.headers.get("content-length") ?? 0) > 8192) return Response.json({ error: "Request is too large." }, { status: 413 });
    const reader = request.body?.getReader();
    if (!reader) return Response.json({ error: "Request body is required." }, { status: 400 });
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 8192) { await reader.cancel(); return Response.json({ error: "Request is too large." }, { status: 413 }); }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    const text = new TextDecoder().decode(bytes);
    const input = publicRequestSchema.parse(JSON.parse(text));
    const receipt = await submitPublicRequest(input);
    return Response.json({ receipt }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
