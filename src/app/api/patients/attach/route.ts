import { requireAccess } from "@/server/access/access";
import { attachPatient, attachPatientSchema } from "@/server/patients/attach-patient";
import { errorResponse } from "@/server/http/errors";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const input = attachPatientSchema.parse(await request.json());
    const access = await requireAccess(request.headers, "patients.write", input.branchId);
    const patient = await attachPatient(access, input);
    return Response.json({ patient }, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
