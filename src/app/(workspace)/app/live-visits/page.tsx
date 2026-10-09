import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccessError, requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { nepalToday } from "@/lib/dates";
import { listVisits } from "@/server/visits/visits";
import { LiveVisits } from "@/features/workspace/live-visits";

export const metadata: Metadata = { title: "Saved visits" };

export default async function LiveVisitsPage({ searchParams }: {
  searchParams: Promise<{ branchId?: string; patientId?: string; visitId?: string }>;
}) {
  let access;
  try { access = await requireAccess(await headers(), "clinical.read"); }
  catch (error) {
    if (error instanceof AccessError && error.status === 401) redirect("/login");
    if (error instanceof AccessError) return <main className="container" style={{ paddingBlock: 80 }}><h1>Access unavailable</h1><p>{error.message}</p></main>;
    throw error;
  }
  const query = await searchParams;
  const branches = await prisma.branch.findMany({
    where: access.isCentral ? { active: true } : { id: access.branchId ?? undefined, active: true },
    select: { id: true, name: true, code: true }, orderBy: { code: "asc" },
  });
  const branchId = access.isCentral && query.branchId && branches.some((branch) => branch.id === query.branchId)
    ? query.branchId : access.branchId ?? "";
  const date = query.patientId ? "" : nepalToday();
  const visits = await listVisits({ ...access, branchId: branchId || null }, {
    ...(query.patientId ? { patientId: query.patientId } : {}),
    ...(date ? { date } : {}),
  });
  const currentStaff = access.roleCode === "DENTIST"
    ? await prisma.staffProfile.findUnique({ where: { userId: access.userId }, select: { id: true } })
    : null;
  return <LiveVisits branches={branches} initialBranchId={branchId} initialDate={date}
    patientId={query.patientId ?? ""} initialVisitId={query.visitId ?? ""} initialVisits={visits}
    canWrite={access.permissions.has("clinical.write")} canPrescribe={access.permissions.has("prescriptions.write")}
    canReadBilling={access.permissions.has("billing.read")}
    currentStaffProfileId={currentStaff?.id ?? null} isCentral={access.isCentral} navigationPermissions={[...access.permissions]} />;
}
