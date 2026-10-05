import { requireAccess } from "@/server/access/access";
import { visitQuery } from "@/server/clinical/diagnostics";
import { readClinicalHistory } from "@/server/clinical/history";
import { errorResponse } from "@/server/http/errors";
export const runtime = "nodejs";
export async function GET(request: Request) { try { const access = await requireAccess(request.headers, "clinical.read"); const { visitId } = visitQuery.parse({ visitId: new URL(request.url).searchParams.get("visitId") }); return Response.json(await readClinicalHistory(access, visitId), { headers: { "Cache-Control": "no-store" } }); } catch (error) { return errorResponse(error); } }
