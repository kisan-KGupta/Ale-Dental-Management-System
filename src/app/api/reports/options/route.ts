import { requireAccess } from "@/server/access/access";
import { errorResponse } from "@/server/http/errors";
import { reportOptions } from "@/server/reports/reports";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const access = await requireAccess(request.headers, "reports.read");
    return Response.json(await reportOptions(access), { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
