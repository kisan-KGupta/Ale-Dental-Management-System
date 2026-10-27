import { requireAccess } from "@/server/access/access";
import { billingOptions, branchQuery } from "@/server/billing/billing";
import { errorResponse } from "@/server/http/errors";
export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const branchId = branchQuery.parse({ branchId: url.searchParams.get("branchId") || undefined }).branchId;
    const patientQuery = url.searchParams.get("patientQuery") || undefined;
    const access = await requireAccess(request.headers, "billing.read", branchId);
    return Response.json(await billingOptions(access, branchId, patientQuery), { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
