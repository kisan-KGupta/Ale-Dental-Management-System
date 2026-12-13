import { pendingDoctorRequests } from "@/server/scheduling/doctor-requests";
import { nepalToday } from "@/lib/dates";
import { requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { errorResponse } from "@/server/http/errors";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const access = await requireAccess(request.headers, "appointments.read");

    const branchFilter = access.branchId ? { branchId: access.branchId } : {};

    const todayStart = new Date(nepalToday() + "T00:00:00Z");
    const doctorFilter = access.roleCode === "DENTIST" ? { doctor: { userId: access.userId } } : {};

    const [pendingRequests, appointments, followUps] = await Promise.all([
      pendingDoctorRequests(access),
      prisma.appointment.findMany({
        where: {
          ...branchFilter,
          ...doctorFilter,
          date: { gte: todayStart },
          status: { in: ["CONFIRMED", "CHECKED_IN", "IN_TREATMENT"] },
        },
        orderBy: [{ date: "asc" }, { startTime: "asc" }],
        take: 30,
        select: {
          id: true,
          date: true,
          startTime: true,
          status: true,
          branchId: true,
          registration: {
            select: {
              patient: {
                select: { id: true, patientNumber: true, name: true, phone: true },
              },
            },
          },
          branch: { select: { name: true } },
          doctor: { select: { id: true, user: { select: { name: true } } } },
          visit: { select: { id: true, startedAt: true, completedAt: true } },
        },
      }),
      prisma.followUp.findMany({
        where: {
          ...branchFilter,
          ...doctorFilter,
          status: "SCHEDULED",
        },
        orderBy: { date: "asc" },
        take: 25,
        select: {
          id: true,
          reason: true,
          date: true,
          status: true,
          branchId: true,
          patientId: true,
          registration: {
            select: {
              patient: { select: { id: true, patientNumber: true, name: true, phone: true } },
            },
          },
          branch: { select: { name: true } },
          doctor: { select: { user: { select: { name: true } } } },
        },
      }),
    ]);

    return Response.json(
      {
        branchId: access.branchId,
        pendingRequests,
        queue: appointments.map((a) => ({
          appointmentId: a.id,
          visitId: a.visit?.id ?? null,
          patientId: a.registration.patient.id,
          patientNumber: a.registration.patient.patientNumber,
          patientName: a.registration.patient.name,
          patientPhone: a.registration.patient.phone,
          branchId: a.branchId,
          branchName: a.branch.name,
          doctorId: a.doctor.id,
          doctorName: a.doctor.user.name,
          date: a.date.toISOString().slice(0, 10),
          startTime: a.startTime.toISOString().slice(11, 16),
          status: a.status,
          chairsideConfirmed: Boolean(a.visit?.startedAt),
        })),
        followUps: followUps.map((f) => ({
          id: f.id,
          patientId: f.patientId,
          patientNumber: f.registration.patient.patientNumber,
          patientName: f.registration.patient.name,
          patientPhone: f.registration.patient.phone,
          branchId: f.branchId,
          branchName: f.branch.name,
          doctorName: f.doctor.user.name,
          reason: f.reason,
          date: f.date.toISOString().slice(0, 10),
          status: f.status,
        })),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return errorResponse(error);
  }
}
