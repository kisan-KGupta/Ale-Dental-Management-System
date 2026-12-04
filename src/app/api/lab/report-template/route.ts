import { requireAccess, AccessError } from "@/server/access/access";
import { errorResponse } from "@/server/http/errors";
import { installOfficialReportTemplate } from "@/server/lab/official-report-template";

export async function POST(request: Request) {
  try {
    const access = await requireAccess(request.headers, "lab.write");
    if (!access.isCentral || access.roleCode !== "SUPER_ADMIN") throw new AccessError(403, "Super Admin access is required to install the report template across branches.");
    return Response.json(await installOfficialReportTemplate(access.userId));
  } catch (error) { return errorResponse(error); }
}
