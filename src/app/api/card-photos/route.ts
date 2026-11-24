import { requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import {
  getUploadSession,
  registerUploadSession,
  saveUploadedPhoto,
} from "@/server/clinical/card-photos-store";
import { errorResponse } from "@/server/http/errors";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const access = await requireAccess(request.headers, "clinical.read");
    const url = new URL(request.url);
    const token = url.searchParams.get("token");

    if (!token) {
      return Response.json({ error: "Session token is required." }, { status: 400 });
    }

    const session = getUploadSession(token);
    if (!session || (!access.isCentral && session.branchId !== access.branchId)) {
      return Response.json({ ready: false, session: null }, { headers: { "Cache-Control": "no-store" } });
    }

    return Response.json(
      {
        ready: Boolean(session.cardPhotoUrl),
        cardPhotoUrl: session.cardPhotoUrl ?? null,
        cardPhotoName: session.cardPhotoName ?? null,
        uploadedAt: session.uploadedAt ?? null,
        session,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { token, cardPhotoUrl, cardPhotoName, patientId, patientNumber, patientName, branchId, action } = body;

    const access = await requireAccess(request.headers, "clinical.write", branchId);
    if (action === "register") {
      if (!access.branchId || !await prisma.branchPatient.findUnique({ where: { branchId_patientId: { branchId: access.branchId, patientId } } })) return Response.json({ error: "Select a registered patient and branch." }, { status: 400 });
      if (getUploadSession(token)) return Response.json({ error: "Session already registered." }, { status: 409 });
      if (!token) return Response.json({ error: "Token is required." }, { status: 400 });
      const session = registerUploadSession({
        token,
        patientId: patientId || "",
        patientNumber: patientNumber || "",
        patientName: patientName || "",
        branchId: access.branchId,
      });
      return Response.json({ ok: true, session }, { headers: { "Cache-Control": "no-store" } });
    }

    if (!token || !cardPhotoUrl) {
      return Response.json(
        { error: "Session token and card photo image are required." },
        { status: 400 }
      );
    }

    const session = getUploadSession(token);
    if (!session || (!access.isCentral && session.branchId !== access.branchId)) return Response.json({ error: "Upload session unavailable." }, { status: 404 });
    const updated = saveUploadedPhoto(token, cardPhotoUrl, cardPhotoName);

    return Response.json(
      {
        ok: true,
        message: "Treatment card photo uploaded successfully from mobile phone.",
        session: updated,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return errorResponse(error);
  }
}
