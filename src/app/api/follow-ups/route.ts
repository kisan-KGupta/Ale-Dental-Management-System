import { requireAccess } from "@/server/access/access";
import { createFollowUp, createFollowUpSchema, readFollowUps, readFollowUpsSchema } from "@/server/clinical/follow-ups";
import { errorResponse } from "@/server/http/errors";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const access = await requireAccess(request.headers, "clinical.read");
    const input = readFollowUpsSchema.parse({ visitId: new URL(request.url).searchParams.get("visitId") });
    return Response.json(await readFollowUps(access, input.visitId), { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}

export async function POST(request: Request) {
  try {
    const access = await requireAccess(request.headers, "clinical.write");
    const input = createFollowUpSchema.parse(await request.json());
    return Response.json({ followUp: await createFollowUp(access, input) }, {
      status: 201, headers: { "Cache-Control": "no-store" },
    });
  } catch (error) { return errorResponse(error); }
}
