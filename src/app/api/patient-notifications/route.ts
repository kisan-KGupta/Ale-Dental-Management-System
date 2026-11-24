import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { requireAccess, AccessError } from "@/server/access/access";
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
    if (error instanceof AccessError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal Server Error" },
      { status: 500 }
    );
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

    const record = await sendPatientNotification(access, parsed.data);
    return NextResponse.json({ notification: record }, { status: 201 });
  } catch (error) {
    if (error instanceof AccessError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal Server Error" },
      { status: 500 }
    );
  }
}
