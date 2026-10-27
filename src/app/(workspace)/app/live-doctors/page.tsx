import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccessError, requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { listDoctorDirectory } from "@/server/staff/doctor-directory";
import { UnifiedWorkspaceShell } from "@/features/workspace/unified-shell";
import { DoctorDirectoryView } from "@/features/workspace/doctor-directory";
import "@/features/workspace/foundation.css";

export const metadata: Metadata = {
  title: "Doctor Directory",
};

export default async function DoctorDirectoryPage({ searchParams }: { searchParams: Promise<{ branchId?: string }> }) {
  let access;
  try {
    access = await requireAccess(await headers(), "patients.read");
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

  const canManage = access.isCentral && access.permissions.has("staff.manage");
  const [doctors, branches, staff, viewer, allBranches] = await Promise.all([
    listDoctorDirectory(access),
    canManage
      ? prisma.branch.findMany({
          where: { active: true },
          select: { id: true, name: true },
          orderBy: { code: "asc" },
        })
      : Promise.resolve([]),
    canManage
      ? prisma.staffProfile.findMany({
          where: { active: true, user: { active: true, role: { code: "DENTIST" } } },
          select: { id: true, branchId: true, user: { select: { name: true } } },
          orderBy: { user: { name: "asc" } },
        })
      : Promise.resolve([]),
    prisma.user.findUniqueOrThrow({
      where: { id: access.userId },
      select: { name: true, role: { select: { name: true } } },
    }),
    prisma.branch.findMany({
      where: access.isCentral ? { active: true } : { id: access.branchId ?? undefined, active: true },
      select: { id: true, name: true, code: true },
      orderBy: { code: "asc" },
    }),
  ]);

  const query = await searchParams;
  const selectedBranchId = access.isCentral ? query.branchId || null : access.branchId;
  return (
    <UnifiedWorkspaceShell
      title="Doctor Directory"
      subtitle="Preserved official dental practitioner directory across all 5 clinic branches."
      breadcrumb={[{ label: "Doctors", href: "/app/live-doctors" }]}
      permissions={[...access.permissions]}
      branches={allBranches}
      currentBranchId={selectedBranchId}
      isCentral={access.isCentral}
      viewer={viewer}
    >
      <div className="foundation-content">
        <p className="mb-4 text-sm text-slate-600">
          Client-supplied doctor names are directory records. Confirmed branch affiliations, qualifications, and active login accounts are maintained below without inventing credentials.
        </p>
        <DoctorDirectoryView
          key={selectedBranchId ?? "all"}
          doctors={selectedBranchId ? doctors.filter((doctor) => doctor.branchIds.includes(selectedBranchId)) : doctors}
          branches={branches}
          staff={staff.map((item) => ({
            id: item.id,
            name: item.user.name,
            branchId: item.branchId,
          }))}
          canManage={canManage}
        />
      </div>
    </UnifiedWorkspaceShell>
  );
}
