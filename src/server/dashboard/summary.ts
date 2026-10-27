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
  const localDayStart = new Date(`${input.date}T00:00:00+05:45`);
  const canSeeFinance = access.permissions.has("billing.read") || access.permissions.has("reports.read");

  const [branches, registrations, activeStaff, activeDoctors, appointments, completedVisits, payments, invoices, labOrdersToday, pendingLabOrders, categoryAllocations, appointmentCounts] = await Promise.all([
    prisma.branch.findMany({
      where: access.isCentral ? { active: true } : { id: access.branchId ?? undefined, active: true },
      select: { id: true, code: true, name: true, publicListed: true },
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
      take: 10,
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
    access.permissions.has("lab.read")
      ? prisma.labOrder.count({ where: { ...branchScope, requestedAt: { gte: localDayStart, lt: new Date(localDayStart.getTime() + 86_400_000) } } })
      : Promise.resolve(0),
    access.permissions.has("lab.read")
      ? prisma.labOrder.groupBy({ by: ["branchId"], where: { ...(access.isCentral ? {} : branchScope), status: { notIn: ["RELEASED", "CANCELLED"] } }, _count: { _all: true } })
      : Promise.resolve([]),
    canSeeFinance
      ? prisma.paymentAllocation.findMany({
          where: { ...branchScope, payment: { paidDate: date } },
          select: { amountPaisa: true, invoice: { select: { category: true } } },
        })
      : Promise.resolve([]),
    prisma.appointment.groupBy({ by: ["status"], where: { ...branchScope, date }, _count: { _all: true } }),
  ]);

  const overviewBranches = branches.filter((branch) => branch.publicListed || (!access.isCentral && branch.id === access.branchId));
  const overviewIds = overviewBranches.map((branch) => branch.id);
  const [branchPatients, branchAppointments] = overviewIds.length ? await Promise.all([
    prisma.branchPatient.groupBy({ by: ["branchId"], where: { branchId: { in: overviewIds } }, _count: { _all: true } }),
    prisma.appointment.groupBy({ by: ["branchId"], where: { branchId: { in: overviewIds }, date }, _count: { _all: true } }),
  ]) : [[], []];

  const statusCount = (status: string) => appointmentCounts.find((item) => item.status === status)?._count._all ?? 0;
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
      appointments: appointmentCounts.reduce((sum, row) => sum + row._count._all, 0),
      pendingAppointments: statusCount("CONFIRMED"),
      checkedInAppointments: statusCount("CHECKED_IN"),
      completedAppointments: statusCount("COMPLETED"),
      completedVisits,
      labOrdersToday,
      pendingLabOrders: pendingLabOrders.filter((row) => !branchId || row.branchId === branchId).reduce((sum, row) => sum + row._count._all, 0),
    },
    branchOverview: overviewBranches.map((branch) => ({
      id: branch.id,
      code: branch.code,
      name: branch.name,
      patients: branchPatients.find((row) => row.branchId === branch.id)?._count._all ?? 0,
      appointments: branchAppointments.find((row) => row.branchId === branch.id)?._count._all ?? 0,
      pendingLabOrders: pendingLabOrders.find((row) => row.branchId === branch.id)?._count._all ?? 0,
    })),
    finance: canSeeFinance
      ? {
          collectedTodayPaisa: (payments?._sum.amountPaisa ?? BigInt(0)).toString(),
          dentalCollectedPaisa: add(categoryAllocations.filter((row) => row.invoice.category === "DENTAL").map((row) => row.amountPaisa)).toString(),
          labCollectedPaisa: add(categoryAllocations.filter((row) => row.invoice.category === "LAB").map((row) => row.amountPaisa)).toString(),
          combinedCollectedPaisa: add(categoryAllocations.filter((row) => row.invoice.category === "COMBINED").map((row) => row.amountPaisa)).toString(),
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
