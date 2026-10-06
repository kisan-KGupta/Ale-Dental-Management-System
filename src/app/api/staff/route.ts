import { requireAccess } from "@/server/access/access";
import { createStaff, createStaffSchema } from "@/server/auth/staff-setup";
import { errorResponse } from "@/server/http/errors";
import { listStaff } from "@/server/staff/administration";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const access = await requireAccess(request.headers, "staff.manage");
    return Response.json({ staff: await listStaff(access) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const access = await requireAccess(request.headers, "staff.manage");
    const input = createStaffSchema.parse(await request.json());
    const result = await createStaff(access, input);
    return Response.json(result, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
