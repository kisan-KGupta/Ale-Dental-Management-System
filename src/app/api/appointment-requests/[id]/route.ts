import { z } from "zod";
import { requireAccess } from "@/server/access/access";
import { declineRequest, reviewRequestPatient } from "@/server/scheduling/appointment-requests";
import { errorResponse } from "@/server/http/errors";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { action } = z.object({ action: z.enum(["decline", "review"]) }).strict().parse(await request.json());
    const access = await requireAccess(request.headers, "appointments.write");
    const { id } = await context.params;
    return Response.json(action === "review" ? await reviewRequestPatient(access, id) : await declineRequest(access, id), { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
