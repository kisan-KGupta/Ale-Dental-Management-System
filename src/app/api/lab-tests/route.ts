import { requireAccess } from "@/server/access/access";
import { labTestSchema, listLabTests, saveLabTest } from "@/server/lab/catalogue";
import { errorResponse } from "@/server/http/errors";
export async function GET(request: Request) {
  try { const branchId = new URL(request.url).searchParams.get("branchId") || undefined; const access = await requireAccess(request.headers, "lab.read", branchId); return Response.json({ tests: await listLabTests(access) }, { headers: { "Cache-Control": "no-store" } }); } catch (error) { return errorResponse(error); }
}
export async function POST(request: Request) {
  try { const input = labTestSchema.parse(await request.json()); const access = await requireAccess(request.headers, "lab.write", input.branchId); return Response.json(await saveLabTest(access, input)); } catch (error) { return errorResponse(error); }
}
