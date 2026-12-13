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
  catch (error) {
    if (error instanceof AccessError && error.status === 401) redirect("/login");
    if (error instanceof AccessError) return <main className="container"><h1>Access unavailable</h1><p>{error.message}</p></main>;
    throw error;
  }

  const { isCentral, branchId, permissions, userId } = access;
  const manage = isCentral && permissions.has("staff.manage");
  const [branches, doctors, accounts, viewer, store] = await Promise.all([
    prisma.branch.findMany({
      where: { active: true, ...(!isCentral && branchId ? { id: branchId } : {}) },
      select: { id: true, name: true, code: true, address: true, district: true, phone: true, publicListed: true },
      orderBy: { code: "asc" },
    }),
    prisma.doctorDirectory.findMany({
      where: { ...(!manage && { active: true }), ...(branchId && { branches: { some: { branchId } } }) },
      include: {
        branches: { where: isCentral ? {} : { branchId: branchId! }, select: { branchId: true } },
        staffProfile: { select: { userId: true, active: true } },
      },
      orderBy: [{ active: "desc" }, { fullName: "asc" }],
    }),
    manage ? prisma.staffProfile.findMany({
      where: { user: { role: { code: "DENTIST" } } },
      select: {
        id: true, branchId: true, active: true, directoryProfile: { select: { id: true } },
        user: { select: { name: true, email: true, active: true, role: { select: { active: true } },
          accounts: { where: { providerId: "credential", password: { not: null } }, select: { id: true }, take: 1 },
          setupTokens: { where: { usedAt: null, expiresAt: { gt: new Date() } }, take: 1, select: { id: true } },
        } },
      },
      orderBy: { user: { name: "asc" } },
    }) : [],
    prisma.user.findUnique({ where: { id: userId }, select: { name: true, role: { select: { name: true } } } }),
    readOperations(),
  ]);

  const byProfile = new Map(accounts.map(account => [account.id, account]));
  const clinics = branches.map(branch => ({
    ...branch, label: branch.name + " · " + (branch.district || branch.code),
    canEdit: permissions.has("settings.manage"), portfolio: store.branchPortfolios[branch.id] ?? empty,
  }));
  return <UnifiedWorkspaceShell title="Portfolios"
    subtitle={manage ? "Manage doctor profiles, branch assignments and sign-in access." : "Browse doctor profiles and clinic information."}
    permissions={[...permissions]} branches={clinics.map(({ id, label, code }) => ({ id, name: label, code }))}
    currentBranchId={branchId} isCentral={isCentral} viewer={viewer ?? undefined}>
    <PortfolioWorkspace key={branchId || "all"} manage={manage} scope={branchId} branches={clinics}
      availableAccounts={accounts.filter(a => !a.directoryProfile && a.active && a.user.active && a.user.role.active && !a.user.email.endsWith("@aledental.invalid"))
        .map(a => ({ id: a.id, name: a.user.name, branchId: a.branchId, email: a.user.email }))}
      doctors={doctors.map(({ staffProfile, branches: affiliations, updatedAt, fullName, ...doctor }) => {
        const account = doctor.staffProfileId ? byProfile.get(doctor.staffProfileId) : undefined;
        const placeholder = account?.user.email.endsWith("@aledental.invalid");
        const status = !manage ? null : !doctor.staffProfileId ? "No login"
          : !account?.active || !account.user.active || !account.user.role.active ? "Inactive"
          : account.user.accounts.length ? "Active" : placeholder ? "No login"
          : account.user.setupTokens.length ? "Setup pending" : "Link needed";
        return {
          ...doctor, name: fullName, updatedAt: updatedAt.toISOString(), branchIds: affiliations.map(a => a.branchId),
          canEdit: manage || Boolean(staffProfile?.active && staffProfile.userId === userId),
          status, email: placeholder ? "" : account?.user.email ?? "", accountBranch: account?.branchId ?? null,
          portfolio: store.doctorPortfolios[doctor.id] ?? empty,
        };
      })} />
  </UnifiedWorkspaceShell>;
}
