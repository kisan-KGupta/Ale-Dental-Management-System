import { requireAccess } from "@/server/access/access";
import { createPlanSchema, createTreatmentPlan, readTreatmentPlans, readTreatmentSchema } from "@/server/clinical/treatment-plans";
import { errorResponse } from "@/server/http/errors";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const access = await requireAccess(request.headers, "clinical.read");
    const input = readTreatmentSchema.parse({ visitId: new URL(request.url).searchParams.get("visitId") });
    return Response.json(await readTreatmentPlans(access, input.visitId), { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}

export async function POST(request: Request) {
  try {
    const access = await requireAccess(request.headers, "clinical.write");
    const input = createPlanSchema.parse(await request.json());
    return Response.json({ plan: await createTreatmentPlan(access, input.visitId) }, {
      status: 201, headers: { "Cache-Control": "no-store" },
    });
  } catch (error) { return errorResponse(error); }
}
