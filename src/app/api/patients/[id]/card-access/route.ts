import { z } from "zod";
import { requireAccess } from "@/server/access/access";
import { boundedBody } from "@/server/http/bounded-body";
import { errorResponse } from "@/server/http/errors";
import { manageCardAccess } from "@/server/mobile/card-access";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return new Response(null, { status: 415 });
    const access = await requireAccess(request.headers, "patients.write");
    const { action } = z.object({ action: z.enum(["issue", "revoke"]) }).parse(JSON.parse(await (await boundedBody(request, 1024)).text()));
    return Response.json(await manageCardAccess(access, (await params).id, action), { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
