import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccessError, requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { listLabTests } from "@/server/lab/catalogue";
import { SavedWorkspaceHeader } from "@/features/workspace/saved-workspace-header";
import { FoundationCatalogue } from "@/features/workspace/foundation-catalogue";
import "@/features/workspace/live-patients.css";
import "@/features/workspace/foundation.css";
export default async function LabPage({ searchParams }: { searchParams: Promise<{ branchId?: string }> }) {
  const query = await searchParams; let access;
  try { access = await requireAccess(await headers(), "lab.read", query.branchId); }
  catch (error) { if (error instanceof AccessError && error.status === 401) redirect("/login"); if (error instanceof AccessError) return <main className="container"><h1>Access unavailable</h1><p>{error.message}</p></main>; throw error; }
  const branches = await prisma.branch.findMany({ where: { active: true, ...(!access.isCentral ? { id: access.branchId! } : {}) }, orderBy: [{ isHead: "desc" }, { code: "asc" }] });
  const branchId = access.branchId ?? branches[0]?.id ?? "";
  const tests = branchId ? await listLabTests({ ...access, branchId }) : [];
  return <main className="live-patients-page"><SavedWorkspaceHeader permissions={[...access.permissions]} branchId={branchId} /><div className="foundation-content"><h1>Lab</h1><p>Branch test catalogue and staff-maintained prices. Existing patient test requests and narrative results remain in the clinical visit workspace.</p>
    <form className="foundation-form"><label>Lab branch<select name="branchId" defaultValue={branchId}>{branches.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><button>Open branch catalogue</button></form>
    <Link href="/app/live-lab/print-template">Review lab report layout</Link>
    <FoundationCatalogue key={branchId} kind="lab" branches={branches.map(item => ({ ...item, updatedAt: item.updatedAt.toISOString() }))} branchId={branchId} tests={tests} canWrite={access.permissions.has("lab.write")} />
  </div></main>;
}
