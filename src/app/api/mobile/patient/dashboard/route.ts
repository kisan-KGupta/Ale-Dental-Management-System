import { prisma } from "@/server/db/prisma";
import { mobileErrorResponse, normalizePhone, requirePatientSession } from "@/server/mobile/patient-auth";
import { listPublicNotices } from "@/server/notices/notice-store";
import { listNotificationsForPatient } from "@/server/notifications/patient-notification-store";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const session = await requirePatientSession(request.headers);

    const [patient, allowedProfiles, upcomingAppointment, nextFollowUp, branches, notices, notifications] =
      await Promise.all([
        prisma.patient.findUnique({
          where: { id: session.patientId },
          select: {
            id: true,
            patientNumber: true,
            qrToken: true,
            name: true,
            phone: true,
            age: true,
            gender: true,
            address: true,
            medicalAlerts: true,
            registrations: {
              orderBy: { registeredAt: "desc" },
              take: 1,
              select: {
                branchId: true,
                registerNumber: true,
                branch: { select: { id: true, name: true, address: true, phone: true } },
              },
            },
          },
        }),
        prisma.patient.findMany({
          where: { id: { in: session.allowedPatientIds }, active: true, ...(session.authenticator ? {} : { NOT: { authenticator: { enabled: true } } }) },
          select: {
            id: true,
            patientNumber: true,
            name: true,
            phone: true,
            age: true,
            gender: true,
          },
        }),
        prisma.appointment.findFirst({
          where: {
            patientId: session.patientId,
            status: { in: ["CONFIRMED", "CHECKED_IN", "IN_TREATMENT"] },
          },
          orderBy: [{ date: "asc" }, { startTime: "asc" }],
          select: {
            id: true,
            date: true,
            startTime: true,
            status: true,
            branch: { select: { id: true, name: true, address: true } },
            doctor: { select: { id: true, user: { select: { name: true } } } },
            service: { select: { id: true, name: true } },
          },
        }),
        prisma.followUp.findFirst({
          where: {
            patientId: session.patientId,
            status: "SCHEDULED",
          },
          orderBy: { date: "asc" },
          select: {
            id: true,
            reason: true,
            date: true,
            status: true,
            branch: { select: { id: true, name: true } },
            doctor: { select: { id: true, user: { select: { name: true } } } },
          },
        }),
        prisma.branch.findMany({
          where: { active: true, publicListed: true },
          orderBy: { name: "asc" },
          select: { id: true, name: true, address: true, phone: true },
        }),
        listPublicNotices().catch(() => ({ notices: [], popupNotice: null })),
        listNotificationsForPatient(session.patientId).catch(() => []),
      ]);

    if (!patient) {
      return Response.json({ error: "Patient not found." }, { status: 404 });
    }

    const primaryReg = patient.registrations[0];

    return Response.json(
      {
        patient: {
          id: patient.id,
          authenticatorEnabled: Boolean(session.authenticator),
          patientNumber: patient.patientNumber,
          qrToken: patient.qrToken,
          name: patient.name,
          phone: patient.phone,
          age: patient.age,
          gender: patient.gender,
          address: patient.address,
          medicalAlerts: patient.medicalAlerts,
          branchId: primaryReg?.branchId ?? null,
          branchName: primaryReg?.branch.name ?? "Butwal Head Office",
          branchAddress: primaryReg?.branch.address ?? "Traffic Chowk, Butwal",
          registerNumber: primaryReg?.registerNumber ?? patient.patientNumber,
        },
        allowedProfiles: allowedProfiles.filter(p => normalizePhone(p.phone ?? "") === session.phone)
          .map(({ id, patientNumber, name, age, gender }) => ({ id, patientNumber, name, age, gender })),
        upcomingAppointment: upcomingAppointment
          ? {
              id: upcomingAppointment.id,
              date: upcomingAppointment.date.toISOString().slice(0, 10),
              startTime: upcomingAppointment.startTime.toISOString().slice(11, 16),
              status: upcomingAppointment.status,
              branchName: upcomingAppointment.branch.name,
              branchAddress: upcomingAppointment.branch.address,
              doctorName: upcomingAppointment.doctor.user.name,
              serviceName: upcomingAppointment.service?.name ?? "Dental Consultation",
            }
          : null,
        nextFollowUp: nextFollowUp
          ? {
              id: nextFollowUp.id,
              reason: nextFollowUp.reason,
              date: nextFollowUp.date.toISOString().slice(0, 10),
              status: nextFollowUp.status,
              branchName: nextFollowUp.branch.name,
              doctorName: nextFollowUp.doctor.user.name,
            }
          : null,
        branches,
        notices: notices.notices.slice(0, 5),
        unreadNotificationCount: notifications.length,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return mobileErrorResponse(error);
  }
}
