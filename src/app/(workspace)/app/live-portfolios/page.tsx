import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccessError, requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { readOperations } from "@/server/operations/store";
import { UnifiedWorkspaceShell } from "@/features/workspace/unified-shell";
import { PortfolioWorkspace } from "@/features/workspace/portfolio-workspace";

const empty = { description: "", services: "", photo: "" };
export default async function PortfoliosPage({ searchParams }: { searchParams: Promise<{ branchId?: string }> }) {
  const query = await searchParams;
  let access;
  try { access = await requireAccess(await headers(), ["patients.read", "settings.manage"], query.branchId); }
  catch (error) { if (error instanceof AccessError && error.status === 401) redirect("/login"); throw error; }
  const [branches, doctors, viewer, store] = await Promise.all([
    prisma.branch.findMany({ where: access.branchId ? { id: access.branchId, active: true } : { active: true }, select: { id: true, name: true, code: true, address: true }, orderBy: { code: "asc" } }),
    prisma.doctorDirectory.findMany({ where: { active: true, ...(access.branchId ? { branches: { some: { branchId: access.branchId } } } : {}) }, select: { id: true, fullName: true, specialty: true, staffProfile: { select: { userId: true } } }, orderBy: { fullName: "asc" } }),
    prisma.user.findUnique({ where: { id: access.userId }, select: { name: true, role: { select: { name: true } } } }),
    readOperations(),
  ]);
  return <UnifiedWorkspaceShell title="Portfolios" subtitle="Branch and doctor profiles with photos." permissions={[...access.permissions]} branches={branches} currentBranchId={access.branchId} isCentral={access.isCentral} viewer={viewer ?? undefined}>
    <PortfolioWorkspace branches={branches.map((branch) => ({ id: branch.id, name: branch.name, subtitle: branch.address || "Address awaiting confirmation", canEdit: access.permissions.has("settings.manage"), portfolio: store.branchPortfolios[branch.id] || empty }))} doctors={doctors.map((doctor) => ({ id: doctor.id, name: doctor.fullName, subtitle: doctor.specialty || "Dental practitioner", canEdit: (access.isCentral && access.permissions.has("staff.manage")) || doctor.staffProfile?.userId === access.userId, portfolio: store.doctorPortfolios[doctor.id] || empty }))} />
  </UnifiedWorkspaceShell>;
}
