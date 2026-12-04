import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccessError, requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { inventoryReport } from "@/server/operations/inventory-report";
import { InventoryWorkspace } from "@/features/workspace/inventory-workspace";
import { InventoryArchive } from "@/features/workspace/inventory-archive";
import { UnifiedWorkspaceShell } from "@/features/workspace/unified-shell";

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ branchId?: string }>;
}) {
  const { branchId } = await searchParams;
  let access;
  try {
    access = await requireAccess(await headers(), "settings.manage");
  } catch (error) {
    if (error instanceof AccessError && error.status === 401)
      redirect("/login");
    throw error;
  }
  if (!access.isCentral || access.roleCode !== "SUPER_ADMIN")
    return (
      <main className="container" style={{ padding: 40 }}>
        <h1>Access unavailable</h1>
        <p>Inventory is available to Super Admin only.</p>
      </main>
    );
  const [branches, viewer, store] = await Promise.all([
    prisma.branch.findMany({
      where: { active: true },
      select: { id: true, name: true, code: true },
      orderBy: { code: "asc" },
    }),
    prisma.user.findUnique({
      where: { id: access.userId },
      select: { name: true, role: { select: { name: true } } },
    }),
    inventoryReport(access),
  ]);
  return (
    <UnifiedWorkspaceShell
      title="Inventory"
      subtitle="Clinic stock, supplier bills and payments."
      permissions={[...access.permissions]}
      branches={branches}
      currentBranchId={branchId}
      isCentral
      viewer={viewer ?? undefined}
    >
      <InventoryWorkspace
        key={branchId ?? "network"}
        initial={store}
        branches={branches}
        scopedBranch={branches.find((b) => b.id === branchId)?.id}
      />
      <InventoryArchive branches={branches} branchId={branchId} />
    </UnifiedWorkspaceShell>
  );
}
