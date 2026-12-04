import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccessError, requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { listPatients } from "@/server/patients/list-patients";
import { UnifiedWorkspaceShell } from "@/features/workspace/unified-shell";
import { BulkNotifications } from "@/features/workspace/bulk-notifications";

export default async function NotifyPage({ searchParams }: { searchParams: Promise<{ branchId?: string; followUpPatient?: string }> }) {
  const query = await searchParams;
  let access;
  try { access = await requireAccess(await headers(), ["patients.write", "appointments.write", "settings.manage"], query.branchId); }
  catch (error) { if (error instanceof AccessError && error.status === 401) redirect("/login"); throw error; }
  const [branches, viewer] = await Promise.all([
    prisma.branch.findMany({ where: access.isCentral ? { active: true } : { id: access.branchId!, active: true }, select: { id: true, name: true, code: true }, orderBy: { code: "asc" } }),
    prisma.user.findUnique({ where: { id: access.userId }, select: { name: true, role: { select: { name: true } } } }),
  ]);
  const branchId = access.branchId || branches[0]?.id || "";
  const patients = query.followUpPatient && branchId
    ? await prisma.patient.findMany({ where: { id: query.followUpPatient, active: true, registrations: { some: { branchId } } }, select: { id: true, patientNumber: true, name: true, phone: true } })
    : branchId ? await listPatients({ ...access, branchId }, { take: 2000 }) : [];
  return <UnifiedWorkspaceShell title="Notify" subtitle="Patient messaging with templates for SMS, WhatsApp and email." permissions={[...access.permissions]} branches={branches} currentBranchId={branchId} isCentral={access.isCentral} viewer={viewer ?? undefined}>
    <BulkNotifications key={branchId + (query.followUpPatient || "")} followUpPatient={patients.find(p => p.id === query.followUpPatient)?.id} patients={patients} branchId={branchId} />
  </UnifiedWorkspaceShell>;
}
