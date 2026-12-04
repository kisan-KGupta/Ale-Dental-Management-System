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

export async function patientFullProfile(access: AccessContext, id: string) {
  const summary = await patientSummary(access, id);
  const { patient, appointments, visits } = summary;

  const where = { patientId: id, branchId: { in: patient.registrations.map((row) => row.branchId) } };
  const [treatmentPlans, prescriptions, invoices, labOrders] = await Promise.all([
    access.permissions.has("clinical.read")
      ? prisma.treatmentPlan.findMany({
          where,
          include: { items: true },
          orderBy: { createdAt: "desc" },
          take: 10,
        })
      : Promise.resolve([]),
    access.permissions.has("clinical.read")
      ? prisma.prescription.findMany({
          where,
          include: { medicines: true, doctor: { select: { user: { select: { name: true } } } } },
          orderBy: { createdAt: "desc" },
          take: 10,
        })
      : Promise.resolve([]),
    access.permissions.has("billing.read")
      ? prisma.invoice.findMany({
          where,
          select: {
            id: true,
            reference: true,
            invoiceDate: true,
            status: true,
            totalPaisa: true,
            allocations: { select: { amountPaisa: true } },
          },
          orderBy: { invoiceDate: "desc" },
          take: 10,
        })
      : Promise.resolve([]),
    access.permissions.has("lab.read")
      ? prisma.labOrder.findMany({
          where,
          select: {
            id: true,
            reference: true,
            status: true,
            requestedAt: true,
            items: { select: { testName: true }, orderBy: [{ position: "asc" }, { testName: "asc" }] },
          },
          orderBy: { requestedAt: "desc" },
          take: 10,
        })
      : Promise.resolve([]),
  ]);

  return {
    patient,
    appointments: appointments.map((a) => ({
      id: a.id,
      date: a.date instanceof Date ? a.date.toISOString().slice(0, 10) : String(a.date),
      startTime: a.startTime.toISOString().slice(11, 16),
      status: a.status,
      doctorName: a.doctor?.user?.name ?? "Attending Doctor",
    })),
    visits: visits.map((v) => ({
      id: v.id,
      branchId: v.branchId,
      visitDate: v.visitDate instanceof Date ? v.visitDate.toISOString().slice(0, 10) : String(v.visitDate),
      doctorName: v.doctor?.user?.name ?? "Attending Doctor",
      status: v.completedAt ? "Completed" : v.startedAt ? "In treatment" : "Waiting",
    })),
    treatmentPlans: treatmentPlans.map((tp) => ({
      id: tp.id,
      status: tp.status,
      createdAt: tp.createdAt.toISOString(),
      items: tp.items.map((it) => ({
        id: it.id,
        procedure: it.procedure,
        tooth: it.toothNumber,
        estimatedPaisa: it.estimatedCostPaisa.toString(),
        status: it.status,
      })),
    })),
    prescriptions: prescriptions.map((p) => ({
      id: p.id,
      createdAt: p.createdAt.toISOString(),
      doctorName: p.doctor?.user?.name ?? "Attending Doctor",
      items: p.medicines.map((m) => ({
        id: m.id,
        medicine: m.name,
        dosage: m.dosage,
        frequency: m.frequency,
        durationDays: m.duration,
        instructions: m.instructions ?? "",
      })),
    })),
    invoices: invoices.map((inv) => {
      const paid = inv.allocations.reduce((sum, a) => sum + a.amountPaisa, BigInt(0));
      const outstanding = inv.totalPaisa > paid ? inv.totalPaisa - paid : BigInt(0);
      return {
        id: inv.id,
        reference: inv.reference,
        invoiceDate: inv.invoiceDate.toISOString().slice(0, 10),
        status: inv.status,
        totalPaisa: inv.totalPaisa.toString(),
        paidPaisa: paid.toString(),
        outstandingPaisa: outstanding.toString(),
      };
    }),
    labOrders: labOrders.map((lo) => ({
      id: lo.id,
      reference: lo.reference,
      status: lo.status,
      requestedAt: lo.requestedAt.toISOString(),
      items: lo.items.map((i) => i.testName),
    })),
    permissions: [...access.permissions],
  };
}
