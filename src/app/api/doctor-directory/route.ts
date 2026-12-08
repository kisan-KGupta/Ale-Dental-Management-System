import { requireAccess } from "@/server/access/access";
import {
  createDoctorDirectory,
  createDoctorDirectorySchema,
  doctorDirectorySchema,
  listDoctorDirectory,
  updateDoctorDirectory,
} from "@/server/staff/doctor-directory";
import { errorResponse } from "@/server/http/errors";

export async function GET(request: Request) {
  try {
    const access = await requireAccess(request.headers, "patients.read");
    return Response.json({ doctors: await listDoctorDirectory(access) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return errorResponse(error); }
}

export async function POST(request: Request) {
  try {
    const access = await requireAccess(request.headers, "staff.manage");
    const body = (await request.json()) as Record<string, unknown>;
    if (body && typeof body === "object" && "id" in body && body.id) {
      const input = doctorDirectorySchema.parse(body);
      return Response.json(await updateDoctorDirectory(access, input));
    }
    const input = createDoctorDirectorySchema.parse(body);
    return Response.json(await createDoctorDirectory(access, input), { status: 201 });
  } catch (error) { return errorResponse(error); }
}
