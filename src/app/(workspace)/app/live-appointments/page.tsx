import type { Metadata } from "next";
import { headers } from "next/headers";
import { z } from "zod";
import { redirect } from "next/navigation";
import { AccessError, requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { nepalToday } from "@/lib/dates";
import { getSchedulingOptions, listAppointments } from "@/server/scheduling/appointments";
import { LiveAppointments } from "@/features/workspace/live-appointments";

export const metadata: Metadata = { title: "Saved appointments" };

export default async function LiveAppointmentsPage({ searchParams }: { searchParams: Promise<{ branchId?: string; date?: string }> }) {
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
  const scopedAccess = { ...access, branchId: selectedBranchId ?? null };
  const [appointments, options] = await Promise.all([
    listAppointments(scopedAccess, { date }),
    selectedBranchId ? getSchedulingOptions(scopedAccess, {}) : Promise.resolve({ patients: [], doctors: [], services: [] }),
  ]);
  return <LiveAppointments key={`${selectedBranchId}-${date}`} branches={branches} initialBranchId={selectedBranchId} initialDate={date} initialAppointments={appointments} initialOptions={options}
    canWrite={access.permissions.has("appointments.write")}
    canReadVisits={access.permissions.has("clinical.read")}
    canWriteVisits={access.permissions.has("clinical.write")} navigationPermissions={[...access.permissions]} />;
}
