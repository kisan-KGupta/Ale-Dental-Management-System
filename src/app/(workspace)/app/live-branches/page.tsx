import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccessError, requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { requireBranchManager } from "@/server/administration/branches";
import { FoundationCatalogue } from "@/features/workspace/foundation-catalogue";
import { UnifiedWorkspaceShell } from "@/features/workspace/unified-shell";
import "@/features/workspace/live-patients.css";
import "@/features/workspace/foundation.css";

export const metadata: Metadata = { title: "Branch management" };

export default async function BranchManagementPage() {
  let access;
  try {
    access = await requireAccess(await headers(), "settings.manage");
    requireBranchManager(access);
  } catch (error) {
    if (error instanceof AccessError && error.status === 401) redirect("/login");
    if (error instanceof AccessError) return <main className="container" style={{ paddingBlock: 80 }}><h1>Access unavailable</h1><p>{error.message}</p></main>;
    throw error;
  }
  const [branches, identities, viewer] = await Promise.all([
    prisma.branch.findMany({ orderBy: [{ isHead: "desc" }, { code: "asc" }] }),
    prisma.pendingClinicIdentity.findMany({ include: { branch: true } }),
    prisma.user.findUnique({
      where: { id: access.userId },
      select: { name: true, role: { select: { name: true } } },
    }),
  ]);
  return (
    <UnifiedWorkspaceShell
      title="Branches"
      subtitle="Central administration of the 5 clinic branches (3 Butwal, 2 Palpa)."
      breadcrumb={[{ label: "Administration", href: "/app/live-branches" }]}
      permissions={[...access.permissions]}
      branches={branches}
      currentBranchId={access.branchId}
      isCentral={access.isCentral}
      viewer={viewer ?? undefined}
    >
      <div className="foundation-content">
        <section className="live-patients-card">
          <h2>Head office and clinic identity</h2>
          <p>Butwal Head Office · branch head: {branches.find(item => item.isHead)?.branchHeadName ?? "Awaiting confirmation"}. This does not assign Super Admin login access.</p>
          {identities.map(item => (
            <p key={item.id}>
              <strong>{item.name}</strong> — associated with {item.branch?.name ?? "a branch awaiting confirmation"}; legal/trading classification pending confirmation.
            </p>
          ))}
        </section>
        <FoundationCatalogue
          kind="branches"
          branches={branches.map(item => ({ ...item, updatedAt: item.updatedAt.toISOString() }))}
        />
      </div>
    </UnifiedWorkspaceShell>
  );
}
