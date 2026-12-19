import { z } from "zod";
import { requireAccess } from "@/server/access/access";
import { reissueStaffSetup } from "@/server/auth/staff-setup";
import { errorResponse } from "@/server/http/errors";

export const runtime = "nodejs";

const inputSchema = z.object({ reset:z.boolean().optional(),email: z.email().trim().toLowerCase().max(254) }).strict();

export async function POST(request: Request) {
  try {
    const access = await requireAccess(request.headers, "staff.manage");
    const { email,reset } = inputSchema.parse(await request.json());
    const result = await reissueStaffSetup(access, email,reset);
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
