import {
  mobileErrorResponse,
  requirePatientSession,
  selectProfileSchema,
  switchPatientProfile,
} from "@/server/mobile/patient-auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const session = await requirePatientSession(request.headers);
    const input = selectProfileSchema.parse(await request.json());
    const result = await switchPatientProfile(session, input.patientId);
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return mobileErrorResponse(error);
  }
}
