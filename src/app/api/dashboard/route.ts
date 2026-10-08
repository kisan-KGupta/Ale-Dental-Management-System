import { requireAccess } from "@/server/access/access";
import { dashboardQuerySchema, dashboardSummary } from "@/server/dashboard/summary";
import { errorResponse } from "@/server/http/errors";
import { nepalToday } from "@/lib/dates";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const input = dashboardQuerySchema.parse({
      date: url.searchParams.get("date") || nepalToday(),
      ...(url.searchParams.get("branchId") ? { branchId: url.searchParams.get("branchId") ?? undefined } : {}),
    });
    const access = await requireAccess(request.headers, "patients.read", input.branchId);
    return Response.json(await dashboardSummary(access, input), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
