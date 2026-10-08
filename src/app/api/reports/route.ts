import { requireAccess } from "@/server/access/access";
import { errorResponse } from "@/server/http/errors";
import { operationalReports, reportQuerySchema } from "@/server/reports/reports";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const raw = Object.fromEntries([...url.searchParams].filter(([, value]) => value !== ""));
    const input = reportQuerySchema.parse(raw);
    const access = await requireAccess(request.headers, "reports.read", input.branchId);
    return Response.json(await operationalReports(access, input), { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
