import { requireAccess } from "@/server/access/access";
import { errorResponse } from "@/server/http/errors";
import { labOrderOptions } from "@/server/lab/orders";

export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    const branchId = new URL(request.url).searchParams.get("branchId");
    if (!branchId) return Response.json({ error: "Choose a branch." }, { status: 400 });
    const access = await requireAccess(request.headers, "lab.read", branchId);
    return Response.json(await labOrderOptions(access, branchId), { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
