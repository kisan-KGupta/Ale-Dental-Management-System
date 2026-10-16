import { requireAccess } from "@/server/access/access";
import { doctorDirectorySchema, listDoctorDirectory, updateDoctorDirectory } from "@/server/staff/doctor-directory";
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
    const input = doctorDirectorySchema.parse(await request.json());
    return Response.json(await updateDoctorDirectory(access, input));
  } catch (error) { return errorResponse(error); }
}
