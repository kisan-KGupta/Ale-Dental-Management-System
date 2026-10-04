import { z } from "zod";
import { requireAccess } from "@/server/access/access";
import { getVisit, updateVisit, updateVisitSchema } from "@/server/visits/visits";
import { errorResponse } from "@/server/http/errors";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const access = await requireAccess(request.headers, "clinical.read");
    const id = z.string().min(1).max(100).parse((await context.params).id);
    return Response.json({ visit: await getVisit(access, id) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}

export async function PATCH(request: Request, context: Context) {
  try {
    const access = await requireAccess(request.headers, "clinical.write");
    const id = z.string().min(1).max(100).parse((await context.params).id);
    const input = updateVisitSchema.parse(await request.json());
    return Response.json({ visit: await updateVisit(access, id, input) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
