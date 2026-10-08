import { z } from "zod";
import type { AccessContext } from "@/server/access/access";
import { AccessError } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";

export class DashboardError extends Error {
  constructor(message: string, public readonly status: 400 | 404 = 400) {
    super(message);
  }
}

export const dashboardQuerySchema = z.object({
  branchId: z.string().min(1).max(100).optional(),
  date: z.iso.date(),
}).strict();

function day(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}

const add = (values: bigint[]) => values.reduce((sum, value) => sum + value, BigInt(0));

export async function dashboardSummary(
  access: AccessContext,
  input: z.infer<typeof dashboardQuerySchema>,
) {
  const branchId = access.isCentral ? input.branchId : access.branchId ?? undefined;
  if (!access.isCentral && input.branchId && input.branchId !== access.branchId) {
    throw new AccessError(403, "This branch is outside your access.");
  }
  if (branchId && !(await prisma.branch.findFirst({ where: { id: branchId, active: true }, select: { id: true } }))) {
    throw new DashboardError("Branch not found.", 404);
  }

  const branchScope = branchId ? { branchId } : {};
  const userBranchScope = branchId ? { branchId } : {};
  const date = day(input.date);
  const canSeeFinance = access.permissions.has("billing.read") || access.permissions.has("reports.read");

  const [branches, registrations, activeStaff, activeDoctors, appointments, completedVisits, payments, invoices] = await Promise.all([
    prisma.branch.findMany({
      where: access.isCentral ? { active: true } : { id: access.branchId ?? undefined, active: true },
      select: { id: true, code: true, name: true },
      orderBy: { code: "asc" },
    }),
    prisma.branchPatient.findMany({
      where: branchScope,
      distinct: ["patientId"],
      select: { patientId: true },
    }),
    prisma.user.count({ where: { active: true, role: { active: true }, ...userBranchScope } }),
    prisma.staffProfile.count({
      where: { active: true, ...branchScope, user: { active: true, role: { active: true, code: "DENTIST" } } },
    }),
    prisma.appointment.findMany({
      where: { ...branchScope, date },
      select: {
        id: true,
        status: true,
        startTime: true,
        endTime: true,
        branch: { select: { name: true } },
        registration: { select: { patient: { select: { patientNumber: true, name: true } } } },
        doctor: { select: { user: { select: { name: true } } } },
        service: { select: { name: true } },
      },
      orderBy: { startTime: "asc" },
      take: 100,
    }),
    prisma.visit.count({ where: { ...branchScope, visitDate: date, completedAt: { not: null } } }),
    canSeeFinance
      ? prisma.payment.aggregate({ where: { ...branchScope, paidDate: date }, _sum: { amountPaisa: true } })
      : Promise.resolve(null),
    canSeeFinance
      ? prisma.invoice.findMany({
          where: { ...branchScope, status: "ISSUED" },
          select: { totalPaisa: true, allocations: { select: { amountPaisa: true } } },
        })
      : Promise.resolve([]),
  ]);

  const statusCount = (status: string) => appointments.filter((item) => item.status === status).length;
  const outstandingPaisa = add(
    invoices.map((invoice) => invoice.totalPaisa - add(invoice.allocations.map((allocation) => allocation.amountPaisa))),
  );

  return {
    scope: { date: input.date, branchId: branchId ?? null },
    branches,
    counts: {
      patients: registrations.length,
      activeStaff,
      activeDoctors,
      appointments: appointments.length,
      pendingAppointments: statusCount("CONFIRMED"),
      checkedInAppointments: statusCount("CHECKED_IN"),
      completedAppointments: statusCount("COMPLETED"),
      completedVisits,
    },
    finance: canSeeFinance
      ? {
          collectedTodayPaisa: (payments?._sum.amountPaisa ?? BigInt(0)).toString(),
          outstandingPaisa: outstandingPaisa.toString(),
        }
      : null,
    appointments: appointments.slice(0, 10).map((appointment) => ({
      id: appointment.id,
      patientNumber: appointment.registration.patient.patientNumber,
      patientName: appointment.registration.patient.name,
      doctorName: appointment.doctor.user.name,
      serviceName: appointment.service?.name ?? null,
      branchName: appointment.branch.name,
      startTime: appointment.startTime.toISOString().slice(11, 16),
      endTime: appointment.endTime.toISOString().slice(11, 16),
      status: appointment.status,
    })),
  };
}
