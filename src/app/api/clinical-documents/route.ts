import { requireAccess } from "@/server/access/access";
import { documentSchema, readDocuments, registerDocument, visitQuery } from "@/server/clinical/diagnostics";
import { errorResponse } from "@/server/http/errors";
import { privateClinicalStorage } from "@/server/clinical/private-storage";
export const runtime = "nodejs";
export async function GET(request: Request) { try { const access = await requireAccess(request.headers, "clinical.read"); const { visitId } = visitQuery.parse({ visitId: new URL(request.url).searchParams.get("visitId") }); return Response.json(await readDocuments(access, visitId), { headers: { "Cache-Control": "no-store" } }); } catch (error) { return errorResponse(error); } }
export async function POST(request: Request) { try { const access = await requireAccess(request.headers, "clinical.write"); const input = documentSchema.parse(await request.json()); return Response.json({ document: await registerDocument(access, input), storageConfigured: privateClinicalStorage.configured }, { status: 201, headers: { "Cache-Control": "no-store" } }); } catch (error) { return errorResponse(error); } }
