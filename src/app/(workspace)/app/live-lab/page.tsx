import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccessError, requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { listLabTests } from "@/server/lab/catalogue";
import { SavedWorkspaceHeader } from "@/features/workspace/saved-workspace-header";
import { FoundationCatalogue } from "@/features/workspace/foundation-catalogue";
import { LiveLabOrders } from "@/features/workspace/live-lab-orders";
import { LabPanels } from "@/features/workspace/lab-panels";
import { labOrderOptions, listLabOrders } from "@/server/lab/orders";
import { listLabPanels } from "@/server/lab/catalogue";
import "@/features/workspace/live-patients.css";
import "@/features/workspace/foundation.css";
import "@/features/workspace/live-lab-orders.css";
export default async function LabPage({ searchParams }: { searchParams: Promise<{ branchId?: string }> }) {
  const query = await searchParams; let access;
  try { access = await requireAccess(await headers(), "lab.read", query.branchId); }
  catch (error) { if (error instanceof AccessError && error.status === 401) redirect("/login"); if (error instanceof AccessError) return <main className="container"><h1>Access unavailable</h1><p>{error.message}</p></main>; throw error; }
  const branches = await prisma.branch.findMany({ where: { active: true, ...(!access.isCentral ? { id: access.branchId! } : {}) }, orderBy: [{ isHead: "desc" }, { code: "asc" }] });
  const branchId = access.branchId ?? branches[0]?.id ?? "";
  const scoped = { ...access, branchId };
  const [tests, options, orders, panels] = branchId ? await Promise.all([listLabTests(scoped), labOrderOptions(scoped, branchId), listLabOrders(scoped, branchId), listLabPanels(scoped)]) : [[], null, [], []];
  return <main className="live-patients-page"><SavedWorkspaceHeader permissions={[...access.permissions]} branchId={branchId} /><div className="foundation-content"><h1>Lab</h1><p>Saved branch orders, sample collection, results, verification, reports and catalogue.</p>
    <form className="foundation-form"><label>Lab branch<select name="branchId" defaultValue={branchId}>{branches.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><button>Open branch catalogue</button></form>
    <Link href="/app/live-lab/print-template">Review lab report layout</Link>
    {options && <LiveLabOrders key={`${branchId}:${tests.map(item => item.updatedAt).join(":")}`} branches={branches} initialBranchId={branchId} initialOptions={options} initialOrders={orders} permissions={[...access.permissions]} />}
    {branchId && <LabPanels branchId={branchId} tests={tests.map(item => ({ id: item.id, name: item.name, active: item.active }))} initialPanels={panels.filter(item => item.branchId === branchId)} canWrite={access.permissions.has("lab.write")} />}
    <FoundationCatalogue key={branchId} kind="lab" branches={branches.map(item => ({ ...item, updatedAt: item.updatedAt.toISOString() }))} branchId={branchId} tests={tests} canWrite={access.permissions.has("lab.write")} />
  </div></main>;
}
