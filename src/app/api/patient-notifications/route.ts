import { prisma } from "@/server/db/prisma";
import { errorResponse } from "@/server/http/errors";
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { requireAccess } from "@/server/access/access";
import {
  listPatientNotifications,
  sendPatientNotification,
} from "@/server/notifications/patient-notification-store";
import { sendPatientNotificationSchema } from "@/data/contracts/notifications";

export async function GET(request: Request) {
  try {
    const access = await requireAccess(await headers(), [
      "patients.read",
      "appointments.read",
      "settings.manage",
    ]);

    const { searchParams } = new URL(request.url);
    const patientId = searchParams.get("patientId") || undefined;
    const branchId = searchParams.get("branchId") || undefined;

    const list = await listPatientNotifications(access, { patientId, branchId });
    return NextResponse.json({ notifications: list });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const access = await requireAccess(await headers(), [
      "patients.write",
      "appointments.write",
      "billing.write",
      "lab.order",
      "settings.manage",
    ]);

    const body = await request.json();
    const parsed = sendPatientNotificationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    if (!access.isCentral && parsed.data.branchId !== access.branchId) {
      return NextResponse.json({ error: "This branch is outside your access." }, { status: 403 });
    }
    const registration = await prisma.branchPatient.findFirst({
      where: { branchId: parsed.data.branchId, patientId: parsed.data.patientId, branch: { active: true }, patient: { active: true } },
      select: { patient: { select: { name: true } } },
    });
    if (!registration) return NextResponse.json({ error: "Patient unavailable at this branch." }, { status: 404 });
    const record = await sendPatientNotification(access, { ...parsed.data, patientName: registration.patient.name });
    return NextResponse.json({ notification: record }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
