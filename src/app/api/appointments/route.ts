import { requireAccess } from "@/server/access/access";
import {
  createAppointment,
  createAppointmentSchema,
  listAppointments,
  listAppointmentsSchema,
} from "@/server/scheduling/appointments";
import { errorResponse } from "@/server/http/errors";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const input = listAppointmentsSchema.parse({
      branchId: url.searchParams.get("branchId") ?? undefined,
      date: url.searchParams.get("date") ?? undefined,
    });
    const access = await requireAccess(request.headers, "appointments.read", input.branchId);
    const appointments = await listAppointments(access, input);
    return Response.json({ appointments }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const input = createAppointmentSchema.parse(await request.json());
    const access = await requireAccess(request.headers, "appointments.write", input.branchId);
    const appointment = await createAppointment(access, input);
    return Response.json({ appointment }, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
