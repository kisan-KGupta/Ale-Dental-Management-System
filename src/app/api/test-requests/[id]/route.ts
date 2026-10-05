import { requireAccess } from "@/server/access/access";
import { testStatusSchema, updateTest } from "@/server/clinical/diagnostics";
import { errorResponse } from "@/server/http/errors";
export const runtime = "nodejs";
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) { try { const access = await requireAccess(request.headers, "clinical.write"); const { status } = testStatusSchema.parse(await request.json()); const { id } = await context.params; return Response.json({ request: await updateTest(access, id, status) }, { headers: { "Cache-Control": "no-store" } }); } catch (error) { return errorResponse(error); } }
