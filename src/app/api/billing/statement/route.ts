import { z } from "zod";
import { requireAccess } from "@/server/access/access";
import { patientBillingStatement } from "@/server/billing/billing";
import { errorResponse } from "@/server/http/errors";

export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const input = z.object({ branchId: z.string().min(1), patientId: z.string().min(1) }).strict().parse({ branchId: params.get("branchId"), patientId: params.get("patientId") });
    const access = await requireAccess(request.headers, "billing.read", input.branchId);
    return Response.json({ statement: await patientBillingStatement(access, input.branchId, input.patientId) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
