import type { Metadata } from "next";
import { headers } from "next/headers";
import { z } from "zod";
import { redirect } from "next/navigation";
import { AccessError, requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { nepalToday } from "@/lib/dates";
import { getSchedulingOptions, listAppointments } from "@/server/scheduling/appointments";
import { LiveAppointments } from "@/features/workspace/live-appointments";
import { UnifiedWorkspaceShell } from "@/features/workspace/unified-shell";

export const metadata: Metadata = { title: "Saved appointments" };

export default async function LiveAppointmentsPage({ searchParams }: { searchParams: Promise<{ branchId?: string; date?: string; patientId?: string; doctorId?: string; requestId?: string }> }) {
  const query = await searchParams;
  let access;
  try {
    access = await requireAccess(await headers(), "appointments.read", query.branchId);
  } catch (error) {
    if (error instanceof AccessError && error.status === 401) redirect("/login");
    if (error instanceof AccessError) return <main className="container" style={{ paddingBlock: 80 }}><h1>Access unavailable</h1><p>{error.message}</p></main>;
    throw error;
  }
  const date = z.iso.date().safeParse(query.date).success ? query.date! : nepalToday();
  const branches = await prisma.branch.findMany({
    where: access.isCentral ? { active: true } : { id: access.branchId ?? undefined, active: true },
    select: { id: true, name: true, code: true },
    orderBy: { code: "asc" },
  });
  const selectedBranchId = branches.find((branch) => branch.id === query.branchId)?.id ?? branches[0]?.id;
  const initialPatient = query.patientId && selectedBranchId ? await prisma.patient.findFirst({
    where: { id: query.patientId, active: true, registrations: { some: { branchId: selectedBranchId } } },
    select: { id: true, name: true, patientNumber: true, phone: true, age: true, gender: true, medicalAlerts: true },
  }) : null;
  const request = query.requestId && selectedBranchId && access.permissions.has("appointments.write") ? await prisma.appointmentRequest.findFirst({
    where: { id: query.requestId, branchId: selectedBranchId, status: "PENDING" },
    select: { id: true, doctorId: true, patientName: true, patientPhone: true, age:true,address:true,note:true,preferredDate: true, timePreference: true, serviceId: true, service: { select: { name: true } } },
  }) : null;
  const scopedAccess = { ...access, branchId: selectedBranchId ?? null };
  const [appointments, options, viewer] = await Promise.all([
    listAppointments(scopedAccess, { date }),
    selectedBranchId ? getSchedulingOptions(scopedAccess, {}) : Promise.resolve({ patients: [], doctors: [], services: [] }),
    prisma.user.findUnique({
      where: { id: access.userId },
      select: { name: true, role: { select: { name: true } } },
    }),
  ]);
  return (
    <UnifiedWorkspaceShell
      title="Appointments"
      subtitle="Bookings, day schedule, check-in, and rescheduling."
      breadcrumb={[{ label: "Appointments", href: "/app/live-appointments" }]}
      permissions={[...access.permissions]}
      branches={branches}
      currentBranchId={selectedBranchId}
      isCentral={access.isCentral}
      viewer={viewer ?? undefined}
    >
      <LiveAppointments
        key={`${selectedBranchId}-${date}-${query.doctorId ?? ""}-${request?.id ?? ""}-${initialPatient?.id ?? ""}`}
        branches={branches}
        initialBranchId={selectedBranchId}
        initialDate={date}
        initialAppointments={appointments}
        initialOptions={options}
        initialPatient={initialPatient}
        initialDoctorId={options.doctors.find(doctor => doctor.id === query.doctorId)?.id}
        initialRequest={request ? { doctorId: request.doctorId, id: request.id, name: request.patientName, phone: request.patientPhone,age:request.age,address:request.address,note:request.note, date: request.preferredDate.toISOString().slice(0, 10), timePreference: request.timePreference, serviceId: request.serviceId, serviceName: request.service?.name ?? "" } : null}
        canWrite={access.permissions.has("appointments.write")}
        canReadVisits={access.permissions.has("clinical.read")}
        canWriteVisits={access.permissions.has("clinical.write")}
        navigationPermissions={[...access.permissions]}
      />
    </UnifiedWorkspaceShell>
  );
}
