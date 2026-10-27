import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccessError, requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { listLabTests, listLabPanels } from "@/server/lab/catalogue";
import { labOrderOptions, listLabOrders } from "@/server/lab/orders";
import { UnifiedWorkspaceShell } from "@/features/workspace/unified-shell";
import { LiveLabWorkspace } from "@/features/workspace/live-lab-workspace";

export const metadata: Metadata = {
  title: "Laboratory Management",
};

export default async function LabPage({
  searchParams,
}: {
  searchParams: Promise<{ branchId?: string }>;
}) {
  const query = await searchParams;
  let access;
  try {
    access = await requireAccess(await headers(), "lab.read", query.branchId);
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

  const [branches, viewer] = await Promise.all([
    prisma.branch.findMany({
      where: { active: true, ...(!access.isCentral ? { id: access.branchId! } : {}) },
      orderBy: [{ isHead: "desc" }, { code: "asc" }],
    }),
    prisma.user.findUniqueOrThrow({
      where: { id: access.userId },
      select: { name: true, role: { select: { name: true } } },
    }),
  ]);

  const branchId = access.branchId ?? branches[0]?.id ?? "";
  const scoped = { ...access, branchId };

  const [tests, options, orders, panels] = branchId
    ? await Promise.all([
        listLabTests(scoped),
        labOrderOptions(scoped, branchId),
        listLabOrders(scoped, branchId),
        listLabPanels(scoped),
      ])
    : [[], null, [], []];

  const defaultOptions = options ?? {
    patients: [],
    doctors: [],
    tests: [],
    panels: [],
  };

  return (
    <UnifiedWorkspaceShell
      title="Lab"
      subtitle="Complete dental laboratory management: orders, sample collection, result entry, verification, released reports, and tests catalogue."
      breadcrumb={[{ label: "Diagnostics & Lab", href: "/app/live-lab" }]}
      permissions={[...access.permissions]}
      branches={branches}
      currentBranchId={branchId}
      isCentral={access.isCentral}
      viewer={viewer}
    >
      <LiveLabWorkspace
        key={branchId}
        branches={branches.map((b) => ({
          ...b,
          updatedAt: b.updatedAt.toISOString(),
        }))}
        currentBranchId={branchId}
        initialOptions={defaultOptions}
        initialOrders={orders}
        catalogueTests={tests}
        cataloguePanels={panels}
        permissions={[...access.permissions]}
      />
    </UnifiedWorkspaceShell>
  );
}
