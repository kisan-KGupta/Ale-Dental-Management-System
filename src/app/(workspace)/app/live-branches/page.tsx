import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccessError, requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { requireBranchManager } from "@/server/administration/branches";
import { SavedWorkspaceHeader } from "@/features/workspace/saved-workspace-header";
import { FoundationCatalogue } from "@/features/workspace/foundation-catalogue";
import "@/features/workspace/live-patients.css";
import "@/features/workspace/foundation.css";
export default async function BranchManagementPage() {
  let access;
  try { access = await requireAccess(await headers(), "settings.manage"); requireBranchManager(access); }
  catch (error) { if (error instanceof AccessError && error.status === 401) redirect("/login"); if (error instanceof AccessError) return <main className="container"><h1>Access unavailable</h1><p>{error.message}</p></main>; throw error; }
  const [branches, identities] = await Promise.all([
    prisma.branch.findMany({ orderBy: [{ isHead: "desc" }, { code: "asc" }] }),
    prisma.pendingClinicIdentity.findMany({ include: { branch: true } }),
  ]);
  return <main className="live-patients-page"><SavedWorkspaceHeader permissions={[...access.permissions]} /><div className="foundation-content"><h1>Branch management</h1><p>Central administration manages the five clinic branches. Deactivate unused branches to preserve patient, finance and audit history. Internal synthetic branches remain available for testing.</p>
    <section className="live-patients-card"><h2>Head office and clinic identity</h2><p>Butwal Head Office · branch head: {branches.find(item => item.isHead)?.branchHeadName ?? "Awaiting confirmation"}. This does not assign Super Admin login access.</p>{identities.map(item => <p key={item.id}><strong>{item.name}</strong> — associated with {item.branch?.name ?? "a branch awaiting confirmation"}; legal/trading classification pending confirmation.</p>)}</section>
    <FoundationCatalogue kind="branches" branches={branches.map(item => ({ ...item, updatedAt: item.updatedAt.toISOString() }))} /></div></main>;
}
