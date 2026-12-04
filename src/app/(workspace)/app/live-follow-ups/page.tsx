import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccessError, requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { UnifiedWorkspaceShell } from "@/features/workspace/unified-shell";
import { FollowUpBoard } from "@/features/workspace/follow-up-board";

export default async function FollowUpsPage({ searchParams }: { searchParams: Promise<{ branchId?: string }> }) {
  const query = await searchParams;
  let access;
  try { access = await requireAccess(await headers(), "clinical.read", query.branchId); }
  catch (error) { if (error instanceof AccessError && error.status === 401) redirect("/login"); throw error; }
  const [branches, viewer, rows] = await Promise.all([
    prisma.branch.findMany({ where: access.isCentral ? { active: true } : { id: access.branchId!, active: true }, select: { id: true, name: true, code: true }, orderBy: { code: "asc" } }),
    prisma.user.findUnique({ where: { id: access.userId }, select: { name: true, role: { select: { name: true } } } }),
    prisma.followUp.findMany({ where: access.branchId ? { branchId: access.branchId } : {}, select: { id: true, date: true, branchId: true, branch: { select: { name: true } }, doctorId: true, doctor: { select: { user: { select: { name: true } } } }, patientId: true, registration: { select: { patient: { select: { name: true } } } }, reason: true, status: true }, orderBy: [{ date: "asc" }, { id: "asc" }], take: 500 }),
  ]);
  return <UnifiedWorkspaceShell title="Follow-ups" subtitle="Scheduled care by doctor and branch." permissions={[...access.permissions]} branches={branches} currentBranchId={access.branchId} isCentral={access.isCentral} viewer={viewer ?? undefined}>
    <FollowUpBoard canNotify={["patients.write","appointments.write","settings.manage"].some(p => access.permissions.has(p))} canWrite={access.permissions.has("clinical.write")} initialRows={rows.map((row) => ({ id: row.id, date: row.date.toISOString().slice(0, 10), branchId: row.branchId, branchName: row.branch.name, doctorId: row.doctorId, doctorName: row.doctor.user.name, patientId: row.patientId, patientName: row.registration.patient.name, reason: row.reason, status: row.status }))} />
  </UnifiedWorkspaceShell>;
}
