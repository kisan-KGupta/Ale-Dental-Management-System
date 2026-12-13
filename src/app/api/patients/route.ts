import { z } from "zod";
import { requireAccess } from "@/server/access/access";
import { errorResponse } from "@/server/http/errors";
import { listPatients } from "@/server/patients/list-patients";
import {
  registerPatient,
  registerPatientSchema,
} from "@/server/patients/register-patient";

export const runtime = "nodejs";

const querySchema = z.object({
  branchId: z.string().min(1).max(100).optional(),
  search: z.string().max(100).optional(),
  take: z.coerce.number().int().min(1).max(2000).optional(),
});

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const { branchId, search, take } = querySchema.parse({
      branchId: url.searchParams.get("branchId") ?? undefined,
      search: url.searchParams.get("search") ?? undefined,
      take: url.searchParams.get("take") ?? undefined,
    });
    const access = await requireAccess(
      request.headers,
      "patients.read",
      branchId,
    );
    const inactive = url.searchParams.get("inactive") === "1";
    if (inactive && !access.isCentral) return Response.json({ error: "Owner access required." }, { status: 403 });
    const skip = z.coerce.number().int().min(0).parse(url.searchParams.get("skip") ?? 0);
    const patients = await listPatients(access, { search, take, skip, inactive });
    return Response.json(
      { patients },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const input = registerPatientSchema.parse(await request.json());
    const access = await requireAccess(
      request.headers,
      "patients.write",
      input.branchId,
    );
    const patient = await registerPatient(access, input);
    return Response.json(
      { patient },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
