import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccessError, requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { readOperations } from "@/server/operations/store";
import { UnifiedWorkspaceShell } from "@/features/workspace/unified-shell";
import { AttendanceWorkspace } from "@/features/workspace/attendance-workspace";

export default async function AttendancePage({ searchParams }: { searchParams: Promise<{ branchId?: string }> }) {
  const query = await searchParams;
  let access;
  try { access = await requireAccess(await headers(), "staff.manage", query.branchId); }
  catch (error) { if (error instanceof AccessError && error.status === 401) redirect("/login"); throw error; }
  const [branches, viewer, staff, store] = await Promise.all([
    prisma.branch.findMany({ where: access.isCentral ? { active: true } : { id: access.branchId!, active: true }, select: { id: true, name: true, code: true }, orderBy: { code: "asc" } }),
    prisma.user.findUnique({ where: { id: access.userId }, select: { name: true, role: { select: { name: true } } } }),
    prisma.staffProfile.findMany({ where: { active: true, ...(access.branchId ? { branchId: access.branchId } : {}), user: { active: true } }, select: { id: true, branchId: true, user: { select: { name: true, role: { select: { code: true } } } } } }),
    readOperations(),
  ]);
  return <UnifiedWorkspaceShell title="Attendance" subtitle="Daily attendance by branch and doctor." permissions={[...access.permissions]} branches={branches} currentBranchId={access.branchId} isCentral={access.isCentral} viewer={viewer ?? undefined}>
    <AttendanceWorkspace initialBranchId={query.branchId ?? access.branchId ?? undefined} initial={store.attendance.filter((row) => !access.branchId || row.branchId === access.branchId)} branches={branches} staff={staff.map((person) => ({ id: person.id, name: person.user.name, branchId: person.branchId, role: person.user.role.code }))} />
  </UnifiedWorkspaceShell>;
}
