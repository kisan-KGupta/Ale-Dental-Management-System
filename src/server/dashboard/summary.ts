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
  doctorId: z.string().min(1).max(100).optional(),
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
  const weekStart = new Date(date);
  weekStart.setUTCDate(weekStart.getUTCDate() - 6);
  const canSeeFinance = access.permissions.has("billing.read") || access.permissions.has("reports.read");

  const [branches, registrations, activeStaff, activeDoctors, appointments, completedVisits, payments, invoices, labOrdersToday, pendingLabOrders, categoryAllocations, appointmentCounts, recentAppointments, activeStaffUsers] = await Promise.all([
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
    prisma.appointment.findMany({
      where: { ...branchScope, date: { gte: weekStart, lte: date } },
      select: { date: true, status: true },
    }),
    prisma.user.findMany({
      where: { active: true, role: { active: true }, ...userBranchScope },
      select: { id: true, name: true, role: { select: { name: true, code: true } } },
      take: 5,
      orderBy: { name: "asc" },
    }),
  ]);

  const overviewBranches = branches.filter((branch) => branch.publicListed || (!access.isCentral && branch.id === access.branchId));
  const overviewIds = overviewBranches.map((branch) => branch.id);
  const [branchPatients, branchAppointments] = overviewIds.length ? await Promise.all([
    prisma.branchPatient.groupBy({ by: ["branchId"], where: { branchId: { in: overviewIds } }, _count: { _all: true } }),
    prisma.appointment.groupBy({ by: ["branchId"], where: { branchId: { in: overviewIds }, date }, _count: { _all: true } }),
  ]) : [[], []];

  // Doctor directory & staff profiles for doctor queue
  const staffDoctors = await prisma.staffProfile.findMany({
    where: {
      active: true,
      user: { active: true, role: { code: "DENTIST", active: true } },
      ...(branchId ? { branchId } : {}),
    },
    select: {
      id: true,
      designation: true,
      specialty: true,
      licenseNumber: true,
      branchId: true,
      branch: { select: { name: true } },
      user: { select: { id: true, name: true } },
    },
    orderBy: { user: { name: "asc" } },
  });

  const currentDoctorProfile = await prisma.staffProfile.findFirst({
    where: {
      userId: access.userId,
      active: true,
      user: { active: true, role: { code: "DENTIST", active: true } },
    },
    select: {
      id: true,
      designation: true,
      specialty: true,
      licenseNumber: true,
      branchId: true,
      branch: { select: { name: true } },
      user: { select: { id: true, name: true } },
    },
  });

  const targetDoctorId =
    input.doctorId ?? currentDoctorProfile?.id ?? staffDoctors[0]?.id ?? null;

  const targetDoctorProfile = targetDoctorId
    ? staffDoctors.find((d) => d.id === targetDoctorId) ?? currentDoctorProfile
    : null;

  const [doctorAppointments, doctorWalkIns, doctorOpenLab, doctorPrescriptions] =
    targetDoctorId
      ? await Promise.all([
          prisma.appointment.findMany({
            where: { doctorId: targetDoctorId, date },
            select: {
              id: true,
              status: true,
              startTime: true,
              endTime: true,
              branchId: true,
              patientId: true,
              branch: { select: { name: true } },
              registration: {
                select: {
                  patient: {
                    select: {
                      id: true,
                      patientNumber: true,
                      name: true,
                      phone: true,
                      age: true,
                      gender: true,
                      medicalAlerts: true,
                    },
                  },
                },
              },
              service: { select: { name: true } },
              visit: {
                select: {
                  id: true,
                  startedAt: true,
                  completedAt: true,
                },
              },
            },
            orderBy: { startTime: "asc" },
          }),
          prisma.visit.findMany({
            where: {
              doctorId: targetDoctorId,
              visitDate: date,
              appointmentId: null,
            },
            select: {
              id: true,
              branchId: true,
              patientId: true,
              startedAt: true,
              completedAt: true,
              branch: { select: { name: true } },
              registration: {
                select: {
                  patient: {
                    select: {
                      id: true,
                      patientNumber: true,
                      name: true,
                      phone: true,
                      age: true,
                      gender: true,
                      medicalAlerts: true,
                    },
                  },
                },
              },
            },
            orderBy: { startedAt: "desc" },
          }),
          access.permissions.has("lab.read")
            ? prisma.labOrder.count({
                where: {
                  referringDoctorId: targetDoctorId,
                  status: { notIn: ["RELEASED", "CANCELLED"] },
                },
              })
            : Promise.resolve(0),
          prisma.prescription.count({
            where: { doctorId: targetDoctorId, date },
          }),
        ])
      : [[], [], 0, 0];

  const doctorQueue = [
    ...doctorAppointments.map((apt) => ({
      id: apt.id,
      patientId: apt.patientId,
      patientNumber: apt.registration.patient.patientNumber,
      patientName: apt.registration.patient.name,
      phone: apt.registration.patient.phone,
      age: apt.registration.patient.age,
      gender: apt.registration.patient.gender,
      medicalAlerts: apt.registration.patient.medicalAlerts,
      startTime: apt.startTime.toISOString().slice(11, 16),
      endTime: apt.endTime.toISOString().slice(11, 16),
      serviceName: apt.service?.name ?? "General Consultation",
      branchId: apt.branchId,
      branchName: apt.branch.name,
      status: apt.status as string,
      visitId: apt.visit?.id ?? null,
      visitStatus: apt.visit?.completedAt
        ? ("COMPLETED" as const)
        : apt.visit?.startedAt
        ? ("IN_PROGRESS" as const)
        : apt.status === "CHECKED_IN"
        ? ("CHECKED_IN" as const)
        : null,
      startedAt: apt.visit?.startedAt?.toISOString() ?? null,
      completedAt: apt.visit?.completedAt?.toISOString() ?? null,
      isWalkIn: false,
    })),
    ...doctorWalkIns.map((walkIn) => ({
      id: `walkin-${walkIn.id}`,
      patientId: walkIn.patientId,
      patientNumber: walkIn.registration.patient.patientNumber,
      patientName: walkIn.registration.patient.name,
      phone: walkIn.registration.patient.phone,
      age: walkIn.registration.patient.age,
      gender: walkIn.registration.patient.gender,
      medicalAlerts: walkIn.registration.patient.medicalAlerts,
      startTime: walkIn.startedAt ? walkIn.startedAt.toISOString().slice(11, 16) : "--:--",
      endTime: walkIn.completedAt ? walkIn.completedAt.toISOString().slice(11, 16) : "--:--",
      serviceName: "Walk-in Consultation",
      branchId: walkIn.branchId,
      branchName: walkIn.branch.name,
      status: walkIn.completedAt ? "COMPLETED" : walkIn.startedAt ? "IN_TREATMENT" : "CHECKED_IN",
      visitId: walkIn.id,
      visitStatus: walkIn.completedAt
        ? ("COMPLETED" as const)
        : walkIn.startedAt
        ? ("IN_PROGRESS" as const)
        : ("CHECKED_IN" as const),
      startedAt: walkIn.startedAt?.toISOString() ?? null,
      completedAt: walkIn.completedAt?.toISOString() ?? null,
      isWalkIn: true,
    })),
  ];

  const waitingCount = doctorQueue.filter(
    (item) => item.status === "CHECKED_IN" && !item.startedAt,
  ).length;
  const inChairCount = doctorQueue.filter(
    (item) => item.status === "IN_TREATMENT" || (item.visitStatus === "IN_PROGRESS" && !item.completedAt),
  ).length;
  const scheduledCount = doctorAppointments.filter((item) => item.status === "CONFIRMED").length;
  const completedCount = doctorQueue.filter(
    (item) => item.status === "COMPLETED" || item.visitStatus === "COMPLETED",
  ).length;

  const statusCount = (status: string) => appointmentCounts.find((item) => item.status === status)?._count._all ?? 0;
  const outstandingPaisa = add(
    invoices.map((invoice) => invoice.totalPaisa - add(invoice.allocations.map((allocation) => allocation.amountPaisa))),
  );

  const daysOfWeek = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const activityTrend = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(date);
    d.setUTCDate(d.getUTCDate() - (6 - i));
    const dayName = daysOfWeek[d.getUTCDay()];
    const isoDate = d.toISOString().slice(0, 10);
    const count = recentAppointments.filter(
      (a) => a.date.toISOString().slice(0, 10) === isoDate,
    ).length;
    return { day: dayName, date: isoDate, count };
  });

  const staffList = activeStaffUsers.map((u) => ({
    id: u.id,
    name: u.name,
    roleName: u.role.name,
  }));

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
    activityTrend,
    staffList,
    doctorDashboard: targetDoctorProfile ? {
      selectedDoctorId: targetDoctorId,
      doctors: staffDoctors.map((d) => ({
        id: d.id,
        name: d.user.name,
        designation: d.designation,
        specialty: d.specialty,
        licenseNumber: d.licenseNumber,
        branchId: d.branchId,
        branchName: d.branch.name,
      })),
      activeDoctor: {
        id: targetDoctorProfile.id,
        name: targetDoctorProfile.user.name,
        designation: targetDoctorProfile.designation,
        specialty: targetDoctorProfile.specialty,
        licenseNumber: targetDoctorProfile.licenseNumber,
        branchName: targetDoctorProfile.branch.name,
      },
      queue: doctorQueue,
      stats: {
        waitingCount,
        inChairCount,
        scheduledCount,
        completedCount,
        openLabCount: doctorOpenLab,
        prescriptionsCount: doctorPrescriptions,
      },
    } : null,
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
