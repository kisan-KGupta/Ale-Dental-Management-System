import { requireAccess } from "@/server/access/access";
import { billingOptions, branchQuery } from "@/server/billing/billing";
import { errorResponse } from "@/server/http/errors";
export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    const branchId = branchQuery.parse({ branchId: new URL(request.url).searchParams.get("branchId") || undefined }).branchId;
    const access = await requireAccess(request.headers, "billing.read", branchId);
    return Response.json(await billingOptions(access, branchId), { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
