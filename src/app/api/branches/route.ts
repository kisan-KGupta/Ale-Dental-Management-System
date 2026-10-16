import { prisma } from "@/server/db/prisma";
import { requireAccess } from "@/server/access/access";
import { branchSchema, requireBranchManager, saveBranch } from "@/server/administration/branches";
import { errorResponse } from "@/server/http/errors";
export async function GET(request: Request) {
  try { const access = await requireAccess(request.headers, "settings.manage"); requireBranchManager(access); return Response.json({ branches: await prisma.branch.findMany({ orderBy: { code: "asc" } }) }, { headers: { "Cache-Control": "no-store" } }); } catch (error) { return errorResponse(error); }
}
export async function POST(request: Request) {
  try { const access = await requireAccess(request.headers, "settings.manage"); const branch = await saveBranch(access, branchSchema.parse(await request.json())); return Response.json({ branch }); } catch (error) { return errorResponse(error); }
}
