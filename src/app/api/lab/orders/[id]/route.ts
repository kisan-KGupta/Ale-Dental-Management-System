import { requireAccess } from "@/server/access/access";
import { errorResponse } from "@/server/http/errors";
import { changeLabStatus, labStatusSchema, readLabOrder } from "@/server/lab/orders";

export const runtime = "nodejs";
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireAccess(request.headers, "lab.read");
    return Response.json({ order: await readLabOrder(access, (await context.params).id) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireAccess(request.headers, "lab.read");
    const input = labStatusSchema.parse(await request.json());
    return Response.json({ order: await changeLabStatus(access, (await context.params).id, input) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
