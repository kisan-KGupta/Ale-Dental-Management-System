import { requireAccess } from "@/server/access/access";
import { createPrescription, createPrescriptionSchema, readPrescriptions, readPrescriptionsSchema } from "@/server/clinical/prescriptions";
import { errorResponse } from "@/server/http/errors";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const access = await requireAccess(request.headers, "clinical.read");
    const input = readPrescriptionsSchema.parse({ visitId: new URL(request.url).searchParams.get("visitId") });
    return Response.json(await readPrescriptions(access, input.visitId), { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}

export async function POST(request: Request) {
  try {
    const access = await requireAccess(request.headers, "prescriptions.write");
    const input = createPrescriptionSchema.parse(await request.json());
    return Response.json({ prescription: await createPrescription(access, input) }, {
      status: 201, headers: { "Cache-Control": "no-store" },
    });
  } catch (error) { return errorResponse(error); }
}
