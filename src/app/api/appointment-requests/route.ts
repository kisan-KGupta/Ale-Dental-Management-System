import { requireAccess } from "@/server/access/access";
import { listPendingRequests } from "@/server/scheduling/appointment-requests";
import { listAppointmentsSchema } from "@/server/scheduling/appointments";
import { errorResponse } from "@/server/http/errors";

export async function GET(request: Request) {
  try {
    const input = listAppointmentsSchema.parse({ branchId: new URL(request.url).searchParams.get("branchId") ?? undefined });
    const access = await requireAccess(request.headers, "appointments.write", input.branchId);
    return Response.json(await listPendingRequests(access), { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
