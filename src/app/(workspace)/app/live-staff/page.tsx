import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccessError, requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { LiveStaff } from "@/features/workspace/live-staff";
import { listStaff } from "@/server/staff/administration";
import { UnifiedWorkspaceShell } from "@/features/workspace/unified-shell";

export const metadata: Metadata = { title: "Staff account setup" };

export default async function LiveStaffPage({ searchParams }: { searchParams: Promise<{ branchId?: string }> }) {
  let access;
  try {
    access = await requireAccess(await headers(), "staff.manage");
  } catch (error) {
    if (error instanceof AccessError && error.status === 401) redirect("/login");
    if (error instanceof AccessError) {
      return <main className="container" style={{ paddingBlock: 80 }}><h1>Access unavailable</h1><p>{error.message}</p></main>;
    }
    throw error;
  }
  const [roles, branches, staff, viewer] = await Promise.all([
    prisma.role.findMany({
      where: { active: true, code: { not: "CASHIER" }, ...(access.isCentral ? {} : { scope: "BRANCH" }) },
      select: { code: true, name: true, scope: true, permissions: { select: { permission: { select: { code: true } } } } },
      orderBy: { name: "asc" },
    }),
    prisma.branch.findMany({
      where: access.isCentral
        ? { active: true }
        : { id: access.branchId ?? undefined, active: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    listStaff(access),
    prisma.user.findUnique({
      where: { id: access.userId },
      select: { name: true, role: { select: { name: true } } },
    }),
  ]);
  const manageableRoles = roles.filter((role) => access.isCentral || (role.code !== "DENTIST" && role.permissions.every(({ permission }) => access.permissions.has(permission.code))));
  const query = await searchParams;
  const selectedBranchId = access.isCentral ? query.branchId || null : access.branchId;
  return (
    <UnifiedWorkspaceShell
      title="Manage staff"
      subtitle="Staff profiles, role assignments, branch privileges, and secure account invitations."
      breadcrumb={[{ label: "Administration", href: "/app/live-staff" }]}
      permissions={[...access.permissions]}
      branches={branches}
      currentBranchId={selectedBranchId}
      isCentral={access.isCentral}
      viewer={viewer ?? undefined}
    >
      <LiveStaff
        key={selectedBranchId ?? "all"}
        scopeBranchId={selectedBranchId}
        roles={manageableRoles.map((role) => ({
          code: role.code,
          name: role.name,
          scope: role.scope,
          permissions: role.permissions.map(({ permission }) => permission.code),
        }))}
        branches={branches}
        initialStaff={staff}
        currentUserId={access.userId}
        navigationPermissions={[...access.permissions]}
      />
    </UnifiedWorkspaceShell>
  );
}
