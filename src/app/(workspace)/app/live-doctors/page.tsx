import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccessError, requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { nepalToday } from "@/lib/dates";
import { listDoctorDirectory } from "@/server/staff/doctor-directory";
import { dashboardQuerySchema, dashboardSummary } from "@/server/dashboard/summary";
import { UnifiedWorkspaceShell } from "@/features/workspace/unified-shell";
import { LiveDoctorsWorkspace } from "@/features/workspace/live-doctors-workspace";
import "@/features/workspace/foundation.css";

export const metadata: Metadata = {
  title: "Doctor Workspace",
};

export default async function DoctorDirectoryPage({
  searchParams,
}: {
  searchParams: Promise<{ branchId?: string; doctorId?: string; tab?: "dashboard" | "directory" }>;
}) {
  const query = await searchParams;
  let access;
  try {
    access = await requireAccess(await headers(), "patients.read", query.branchId);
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

  const selectedBranchId = access.isCentral ? query.branchId || null : access.branchId;
  const canManage = access.isCentral && access.permissions.has("staff.manage");
  const dashboardInput = dashboardQuerySchema.parse({
    date: nepalToday(),
    ...(selectedBranchId ? { branchId: selectedBranchId } : {}),
    ...(query.doctorId ? { doctorId: query.doctorId } : {}),
  });

  const [doctors, branches, staff, viewer, allBranches, summary] = await Promise.all([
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
      select: { name: true, role: { select: { name: true, code: true } } },
    }),
    prisma.branch.findMany({
      where: access.isCentral ? { active: true } : { id: access.branchId ?? undefined, active: true },
      select: { id: true, name: true, code: true },
      orderBy: { code: "asc" },
    }),
    dashboardSummary(access, dashboardInput),
  ]);

  return (
    <UnifiedWorkspaceShell
      title="Doctor Workspace"
      subtitle="Doctor consultation queue, clinical chairside care, and practitioner directory."
      breadcrumb={[{ label: "Doctors", href: "/app/live-doctors" }]}
      permissions={[...access.permissions]}
      branches={allBranches}
      currentBranchId={selectedBranchId}
      isCentral={access.isCentral}
      viewer={viewer}
    >
      <div className="foundation-content">
        <LiveDoctorsWorkspace
          doctorDashboard={summary.doctorDashboard ?? null}
          directoryDoctors={selectedBranchId ? doctors.filter((doctor) => doctor.branchIds.includes(selectedBranchId)) : doctors}
          branches={branches}
          staff={staff.map((item) => ({
            id: item.id,
            name: item.user.name,
            branchId: item.branchId,
          }))}
          canManage={canManage}
          canWriteVisits={access.permissions.has("clinical.write")}
          canPrescribe={access.permissions.has("prescriptions.write")}
          currentBranchId={selectedBranchId}
          currentDate={summary.scope.date}
          initialTab={query.tab ?? "dashboard"}
        />
      </div>
    </UnifiedWorkspaceShell>
  );
}
