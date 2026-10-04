import { requireAccess } from "@/server/access/access";
import { getSchedulingOptions, schedulingOptionsSchema } from "@/server/scheduling/appointments";
import { errorResponse } from "@/server/http/errors";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const input = schedulingOptionsSchema.parse({
      branchId: url.searchParams.get("branchId") ?? undefined,
      patientQuery: url.searchParams.get("patientQuery") ?? undefined,
    });
    const access = await requireAccess(request.headers, "appointments.read", input.branchId);
    const options = await getSchedulingOptions(access, input);
    return Response.json(options, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
