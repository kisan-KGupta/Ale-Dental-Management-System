import { z } from "zod";
import { requireAccess } from "@/server/access/access";
import { declineRequest } from "@/server/scheduling/appointment-requests";
import { errorResponse } from "@/server/http/errors";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    z.object({ action: z.literal("decline") }).strict().parse(await request.json());
    const access = await requireAccess(request.headers, "appointments.write");
    const { id } = await context.params;
    return Response.json(await declineRequest(access, id), { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
