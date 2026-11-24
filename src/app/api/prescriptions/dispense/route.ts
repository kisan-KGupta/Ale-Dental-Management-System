import { requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { listDispenseItems, createDispenseItem, markItemDispensed, updateDispenseMedicines } from "@/server/clinical/dispense-store";
import { errorResponse } from "@/server/http/errors";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const branchId = url.searchParams.get("branchId");
    const statusParam = url.searchParams.get("status") as "ALL" | "PENDING_DISPENSE" | "DISPENSED" | null;
    const access = await requireAccess(request.headers, ["clinical.read", "patients.write"], branchId || undefined);
    if (!access.permissions.has("clinical.read") && access.roleCode !== "RECEPTIONIST") return Response.json({ error: "Access unavailable." }, { status: 403 });
    const items = await listDispenseItems(access.branchId, statusParam ?? undefined);

    const pendingCount = items.filter((it) => it.status === "PENDING_DISPENSE").length;

    return Response.json(
      {
        total: items.length,
        pendingCount,
        items,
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
    if (!body.patientId || !body.patientName) {
      return Response.json(
        { error: "Patient details are required to submit a prescription." },
        { status: 400 }
      );
    }

    const access = await requireAccess(request.headers, "prescriptions.write", body.branchId);
    if (!access.branchId || !await prisma.branchPatient.findUnique({ where: { branchId_patientId: { branchId: access.branchId, patientId: body.patientId } } })) return Response.json({ error: "Select a registered patient and branch." }, { status: 400 });
    const visit = typeof body.visitId === "string" && await prisma.visit.findFirst({
      where: { id: body.visitId, branchId: access.branchId, patientId: body.patientId, ...(access.roleCode === "DENTIST" ? { doctor: { userId: access.userId } } : {}) },
      select: { id: true, doctorId: true, branch: { select: { name: true } }, registration: { select: { patient: { select: { patientNumber: true, name: true, phone: true, age: true, gender: true } } } }, doctor: { select: { user: { select: { name: true } } } } },
    });
    if (!visit) return Response.json({ error: "Choose the matching saved visit." }, { status: 400 });
    const item = await createDispenseItem({
      visitId: visit.id,
      patientId: body.patientId,
      patientNumber: visit.registration.patient.patientNumber,
      patientName: visit.registration.patient.name,
      phone: visit.registration.patient.phone ?? undefined,
      age: visit.registration.patient.age ?? undefined,
      gender: visit.registration.patient.gender ?? undefined,
      branchId: access.branchId,
      branchName: visit.branch.name,
      doctorId: visit.doctorId,
      doctorName: visit.doctor.user.name,
      cardPhotoUrl: body.cardPhotoUrl,
      cardPhotoName: body.cardPhotoName,
      cardPhotoCaption: body.cardPhotoCaption,
      medicines: Array.isArray(body.medicines) ? body.medicines : [],
      clinicalNotes: body.clinicalNotes,
    }, access.userId);

    // Mark doctor-side visit completed and audit it
    await prisma.visit.updateMany({
      where: { id: visit.id, completedAt: null },
      data: { completedAt: new Date() },
    });
    await prisma.auditEvent.create({
      data: {
        actorId: access.userId,
        branchId: access.branchId,
        action: "visit.completed",
        subject: "visit",
        subjectId: visit.id,
      },
    });

    return Response.json(
      {
        ok: true,
        message: "Prescription and card photo submitted successfully. Reception has been alerted for medicine dispensing.",
        item,
      },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { id, action, dispensingNotes } = body;

    if (!id) {
      return Response.json({ error: "Item ID is required." }, { status: 400 });
    }

    const access = await requireAccess(request.headers, ["prescriptions.write", "patients.write"]);
    if (!access.permissions.has("prescriptions.write") && access.roleCode !== "RECEPTIONIST") return Response.json({ error: "Access unavailable." }, { status: 403 });
    if (!(await listDispenseItems(access.branchId)).some(item => item.id === id)) return Response.json({ error: "Prescription unavailable." }, { status: 404 });
    if (action === "update_medicines") {
      const updated = await updateDispenseMedicines(id, body.medicines || [], access.userId);
      if (!updated) return Response.json({ error: "Prescription not found." }, { status: 404 });
      return Response.json(
        {
          ok: true,
          message: "Prescription medicines updated successfully.",
          item: updated,
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    if (action === "dispense") {
      const updated = await markItemDispensed(
        id,
        access.userId,
        dispensingNotes
      );
      if (!updated) {
        return Response.json({ error: "Prescription not found." }, { status: 404 });
      }
      return Response.json(
        {
          ok: true,
          message: `Medicines successfully dispensed to ${updated.patientName}!`,
          item: updated,
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    return Response.json({ error: "Invalid action." }, { status: 400 });
  } catch (error) {
    return errorResponse(error);
  }
}
