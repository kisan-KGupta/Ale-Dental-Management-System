import { requireAccess } from "@/server/access/access";
import { errorResponse } from "@/server/http/errors";
import { staffDetails, updateStaff, updateStaffSchema } from "@/server/staff/administration";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const access = await requireAccess(request.headers, "staff.manage");
    const { id } = await context.params;
    return Response.json(await staffDetails(access, id), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request, context: Context) {
  try {
    const access = await requireAccess(request.headers, "staff.manage");
    const { id } = await context.params;
    const input = updateStaffSchema.parse(await request.json());
    return Response.json(await updateStaff(access, id, input), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
