import { requireAccess } from "@/server/access/access";
import { createClinicalNote, createClinicalNoteSchema, readClinicalNotes, readClinicalNotesSchema } from "@/server/clinical/notes";
import { errorResponse } from "@/server/http/errors";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const access = await requireAccess(request.headers, "clinical.read");
    const input = readClinicalNotesSchema.parse({ visitId: new URL(request.url).searchParams.get("visitId") });
    return Response.json(await readClinicalNotes(access, input.visitId), { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}

export async function POST(request: Request) {
  try {
    const access = await requireAccess(request.headers, "clinical.write");
    const input = createClinicalNoteSchema.parse(await request.json());
    return Response.json({ note: await createClinicalNote(access, input) }, {
      status: 201, headers: { "Cache-Control": "no-store" },
    });
  } catch (error) { return errorResponse(error); }
}
