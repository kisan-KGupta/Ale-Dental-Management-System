import { requireAccess } from "@/server/access/access";
import { labPanelSchema, listLabPanels, saveLabPanel } from "@/server/lab/catalogue";
import { errorResponse } from "@/server/http/errors";

export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    const branchId = new URL(request.url).searchParams.get("branchId") || undefined;
    const access = await requireAccess(request.headers, "lab.read", branchId);
    return Response.json({ panels: await listLabPanels(access) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
export async function POST(request: Request) {
  try {
    const input = labPanelSchema.parse(await request.json());
    const access = await requireAccess(request.headers, "lab.write", input.branchId);
    return Response.json(await saveLabPanel(access, input), { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
