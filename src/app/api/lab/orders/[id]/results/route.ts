import { requireAccess } from "@/server/access/access";
import { errorResponse } from "@/server/http/errors";
import { labResultSchema, recordLabResult } from "@/server/lab/orders";

export const runtime = "nodejs";
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireAccess(request.headers, ["lab.result", "lab.write"]);
    const input = labResultSchema.parse(await request.json());
    return Response.json({ order: await recordLabResult(access, (await context.params).id, input) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
