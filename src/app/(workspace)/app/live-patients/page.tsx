import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccessError, requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { listPatients } from "@/server/patients/list-patients";
import { LivePatients } from "@/features/workspace/live-patients";
import { UnifiedWorkspaceShell } from "@/features/workspace/unified-shell";

export const metadata: Metadata = { title: "Saved patients" };

export default async function LivePatientsPage({ searchParams }: { searchParams: Promise<{ branchId?: string }> }) {
  let access;
  try {
    access = await requireAccess(await headers(), "patients.read");
  } catch (error) {
    if (error instanceof AccessError && error.status === 401) {
      redirect("/login");
    }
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

  const query = await searchParams;
  const selectedBranchId = access.isCentral ? query.branchId || null : access.branchId;
  const [branches, initialPatients, viewer] = await Promise.all([
    prisma.branch.findMany({
      where: access.isCentral
        ? { active: true }
        : { id: access.branchId ?? undefined, active: true },
      select: { id: true, name: true, code: true },
      orderBy: { code: "asc" },
    }),
    listPatients({ ...access, branchId: selectedBranchId }),
    prisma.user.findUnique({
      where: { id: access.userId },
      select: { name: true, role: { select: { name: true } } },
    }),
  ]);
  return (
    <UnifiedWorkspaceShell
      title="Patients"
      subtitle="Comprehensive multi-branch patient registry and medical identity."
      breadcrumb={[{ label: "Patients", href: "/app/live-patients" }]}
      permissions={[...access.permissions]}
      branches={branches}
      currentBranchId={selectedBranchId}
      isCentral={access.isCentral}
      viewer={viewer ?? undefined}
    >
      <LivePatients
        key={selectedBranchId ?? "all"}
        initialBranchId={selectedBranchId ?? ""}
        branches={branches}
        initialPatients={initialPatients}
        isCentral={access.isCentral}
        canWrite={access.permissions.has("patients.write")}
        canReadVisits={access.permissions.has("clinical.read")}
        navigationPermissions={[...access.permissions]}
      />
    </UnifiedWorkspaceShell>
  );
}
