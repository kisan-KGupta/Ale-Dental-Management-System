import { prisma } from "@/server/db/prisma";
import { AccessError, type AccessContext } from "@/server/access/access";
import { SchedulingError } from "@/server/scheduling/appointments";

export async function permittedPatient(access: AccessContext, id: string) {
  if (!access.permissions.has("patients.read") || (!access.isCentral && !access.branchId)) throw new AccessError(403, "Patient access is required.");
  const patient = await prisma.patient.findFirst({
    where: {
      id,
      active: true,
      registrations: {
        some: {
          ...(access.branchId ? { branchId: access.branchId } : {}),
          branch: { active: true },
        },
      },
    },
    select: {
      id: true,
      name: true,
      patientNumber: true,
      phone: true,
      age: true,
      gender: true,
      address: true,
      emergencyContact: true,
      medicalAlerts: true,
      qrToken: true,
      registrations: {
        where: {
          ...(access.branchId ? { branchId: access.branchId } : {}),
          branch: { active: true },
        },
        select: {
          branchId: true,
          registerNumber: true,
          branch: { select: { name: true } },
        },
      },
    },
  });
  if (!patient) throw new SchedulingError("Patient unavailable in your permitted branches.", 404);
  return patient;
}

export async function resolvePatientQr(access: AccessContext, token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) throw new SchedulingError("Patient QR is unavailable.", 404);
  const lookup = await prisma.patient.findUnique({ where: { qrToken: token }, select: { id: true } });
  if (!lookup) throw new SchedulingError("Patient QR is unavailable.", 404);
  const patient = await permittedPatient(access, lookup.id);
  await prisma.auditEvent.create({ data: { actorId: access.userId, branchId: access.branchId, action: "patient.qr_scanned", subject: "patient", subjectId: patient.id } });
  return patient.id;
}

export async function patientSummary(access: AccessContext, id: string) {
  const patient = await permittedPatient(access, id);
  const where = { patientId: id, branchId: { in: patient.registrations.map(item => item.branchId) } };
  const appointments = access.permissions.has("appointments.read") ? await prisma.appointment.findMany({ where, select: { id: true, date: true, startTime: true, status: true, doctor: { select: { user: { select: { name: true } } } } }, orderBy: { date: "desc" }, take: 20 }) : [];
  const visits = access.permissions.has("clinical.read") ? await prisma.visit.findMany({ where, select: { id: true, branchId: true, visitDate: true, completedAt: true, startedAt: true, doctor: { select: { user: { select: { name: true } } } } }, orderBy: { visitDate: "desc" }, take: 30 }) : [];
  return { patient, appointments, visits };
}
