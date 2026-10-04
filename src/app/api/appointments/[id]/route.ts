import { requireAccess } from "@/server/access/access";
import { updateAppointment, updateAppointmentSchema } from "@/server/scheduling/appointments";
import { errorResponse } from "@/server/http/errors";

export const runtime = "nodejs";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const access = await requireAccess(request.headers, "appointments.write");
    const input = updateAppointmentSchema.parse(await request.json());
    const { id } = await context.params;
    const appointment = await updateAppointment(access, id, input);
    return Response.json({ appointment }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
