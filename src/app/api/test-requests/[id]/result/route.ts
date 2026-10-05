import { requireAccess } from "@/server/access/access";
import { recordResult, resultSchema } from "@/server/clinical/diagnostics";
import { errorResponse } from "@/server/http/errors";
export const runtime = "nodejs";
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) { try { const access = await requireAccess(request.headers, "clinical.write"); const { summary } = resultSchema.parse(await request.json()); const { id } = await context.params; return Response.json({ request: await recordResult(access, id, summary) }, { status: 201, headers: { "Cache-Control": "no-store" } }); } catch (error) { return errorResponse(error); } }
