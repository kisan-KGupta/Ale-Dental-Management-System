import { z } from "zod";
import { requireAccess } from "@/server/access/access";
import { addItemSchema, addTreatmentItem } from "@/server/clinical/treatment-plans";
import { errorResponse } from "@/server/http/errors";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const access = await requireAccess(request.headers, "clinical.write");
    const id = z.string().min(1).max(100).parse((await context.params).id);
    const input = addItemSchema.parse(await request.json());
    return Response.json({ plan: await addTreatmentItem(access, id, input) }, {
      status: 201, headers: { "Cache-Control": "no-store" },
    });
  } catch (error) { return errorResponse(error); }
}
