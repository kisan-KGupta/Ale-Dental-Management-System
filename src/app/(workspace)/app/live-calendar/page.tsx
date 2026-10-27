import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { AccessError, requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { nepalToday } from "@/lib/dates";
import { UnifiedWorkspaceShell } from "@/features/workspace/unified-shell";
import { LiveCalendarView } from "@/features/workspace/live-calendar-view";

export const metadata: Metadata = {
  title: "Appointment Calendar",
};

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; branchId?: string }>;
}) {
  const query = await searchParams;
  let access;
  try {
    access = await requireAccess(await headers(), "appointments.read", query.branchId || undefined);
  } catch (error) {
    if (error instanceof AccessError && error.status === 401) redirect("/login");
    if (error instanceof AccessError) {
      return (
        <main className="container" style={{ paddingBlock: 80 }}>
          <h1>Access unavailable</h1>
          <p>{error.message}</p>
        </main>
      );
    }
    throw error;
  }

  const parsedDate = z.iso.date().safeParse(query.date ?? nepalToday());
  const selectedDate = parsedDate.success ? parsedDate.data : nepalToday();

  // Load branches, viewer, doctors, patients, services
  const [branches, viewer] = await Promise.all([
    prisma.branch.findMany({
      where: { active: true, ...(!access.isCentral ? { id: access.branchId! } : {}) },
      select: { id: true, name: true, code: true },
      orderBy: [{ isHead: "desc" }, { code: "asc" }],
    }),
    prisma.user.findUniqueOrThrow({
      where: { id: access.userId },
      select: { name: true, role: { select: { name: true } } },
    }),
  ]);

  const activeBranchId = access.branchId ?? branches[0]?.id ?? "";

  const [doctors, patients, services] = await Promise.all([
    prisma.staffProfile.findMany({
      where: {
        active: true,
        user: { active: true, role: { code: "DENTIST", active: true } },
        ...(activeBranchId ? { branchId: activeBranchId } : {}),
      },
      select: {
        id: true,
        user: { select: { name: true } },
      },
      orderBy: { user: { name: "asc" } },
    }),
    prisma.branchPatient.findMany({
      where: {
        ...(activeBranchId ? { branchId: activeBranchId } : {}),
      },
      select: {
        patient: {
          select: { id: true, patientNumber: true, name: true },
        },
      },
      take: 100,
      orderBy: { patient: { name: "asc" } },
    }),
    prisma.service.findMany({
      where: { active: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  // Compute 30 days before and after selected date to cover Month/Week/Agenda views
  const rangeStart = new Date(`${selectedDate}T00:00:00.000Z`);
  rangeStart.setUTCDate(rangeStart.getUTCDate() - 31);
  const rangeEnd = new Date(`${selectedDate}T00:00:00.000Z`);
  rangeEnd.setUTCDate(rangeEnd.getUTCDate() + 35);

  const rawAppointments = await prisma.appointment.findMany({
    where: {
      ...(activeBranchId ? { branchId: activeBranchId } : {}),
      date: {
        gte: rangeStart,
        lte: rangeEnd,
      },
    },
    select: {
      id: true,
      branchId: true,
      patientId: true,
      doctorId: true,
      date: true,
      startTime: true,
      endTime: true,
      status: true,
      updatedAt: true,
      service: { select: { name: true } },
      doctor: { select: { user: { select: { name: true } } } },
      registration: { select: { patient: { select: { name: true, patientNumber: true } } } },
      branch: { select: { name: true } },
      visit: { select: { id: true } },
    },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
    take: 500,
  });

  const formattedAppointments = rawAppointments.map((app) => ({
    id: app.id,
    branchId: app.branchId,
    branchName: app.branch.name,
    patientId: app.patientId,
    patientNumber: app.registration.patient.patientNumber,
    patientName: app.registration.patient.name,
    doctorId: app.doctorId,
    doctorName: app.doctor.user.name,
    serviceName: app.service?.name ?? null,
    date: app.date.toISOString().slice(0, 10),
    startTime: app.startTime.toISOString().slice(11, 16),
    endTime: app.endTime.toISOString().slice(11, 16),
    status: app.status,
    updatedAt: app.updatedAt.toISOString(),
    visitId: app.visit?.id ?? null,
  }));

  const doctorOptions = doctors.map((d) => ({
    id: d.id,
    name: d.user.name,
  }));

  const patientOptions = Array.from(
    new Map(patients.map((bp) => [bp.patient.id, bp.patient])).values()
  );

  return (
    <UnifiedWorkspaceShell
      title="Appointment Calendar"
      subtitle="Interactive multi-lane dental diary with Day, Week, Month, and Agenda scheduling. Bilingual AD and Bikram Sambat (BS) support."
      breadcrumb={[{ label: "Appointments", href: "/app/live-appointments" }]}
      permissions={[...access.permissions]}
      branches={branches}
      currentBranchId={activeBranchId}
      isCentral={access.isCentral}
      viewer={viewer}
    >
      <LiveCalendarView
        key={`${activeBranchId}:${query.date ?? ""}`}
        branches={branches}
        currentBranchId={activeBranchId}
        initialDate={selectedDate}
        appointments={formattedAppointments}
        doctors={doctorOptions}
        patients={patientOptions}
        services={services}
        canWrite={access.permissions.has("appointments.write")}
        canReadVisits={access.permissions.has("clinical.read")}
        isCentral={access.isCentral}
      />
    </UnifiedWorkspaceShell>
  );
}
