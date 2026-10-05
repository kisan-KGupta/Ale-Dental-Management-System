import { requireAccess } from "@/server/access/access";
import { createTest, createTestSchema, readTests, visitQuery } from "@/server/clinical/diagnostics";
import { errorResponse } from "@/server/http/errors";
export const runtime = "nodejs";
export async function GET(request: Request) { try { const access = await requireAccess(request.headers, "clinical.read"); const { visitId } = visitQuery.parse({ visitId: new URL(request.url).searchParams.get("visitId") }); return Response.json(await readTests(access, visitId), { headers: { "Cache-Control": "no-store" } }); } catch (error) { return errorResponse(error); } }
export async function POST(request: Request) { try { const access = await requireAccess(request.headers, "clinical.write"); const input = createTestSchema.parse(await request.json()); return Response.json({ request: await createTest(access, input) }, { status: 201, headers: { "Cache-Control": "no-store" } }); } catch (error) { return errorResponse(error); } }
