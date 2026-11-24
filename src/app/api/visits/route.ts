import { requireAccess } from "@/server/access/access";
import { createVisit, createVisitSchema, listVisits, listVisitsSchema } from "@/server/visits/visits";
import { errorResponse } from "@/server/http/errors";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const input = listVisitsSchema.parse({
      branchId: url.searchParams.get("branchId") ?? undefined,
      patientId: url.searchParams.get("patientId") ?? undefined,
      doctorId: url.searchParams.get("doctorId") ?? undefined,
      date: url.searchParams.get("date") ?? undefined,
    });
    const access = await requireAccess(request.headers, "clinical.read", input.branchId);
    return Response.json({ visits: await listVisits(access, input) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}

export async function POST(request: Request) {
  try {
    const input = createVisitSchema.parse(await request.json());
    const access = await requireAccess(request.headers, ["appointments.write", "clinical.write"]);
    const visit = await createVisit(access, input);
    return Response.json({ visit }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
