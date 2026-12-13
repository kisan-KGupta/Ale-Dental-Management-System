import { mobileErrorResponse, requirePatientSession } from "@/server/mobile/patient-auth";
import { listNotificationsForPatient } from "@/server/notifications/patient-notification-store";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const session = await requirePatientSession(request.headers);
    const notifications = await listNotificationsForPatient(session.patientId);
    return Response.json(
      { notifications },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return mobileErrorResponse(error);
  }
}
