import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccessError, requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { listDoctorDirectory } from "@/server/staff/doctor-directory";
import { SavedWorkspaceHeader } from "@/features/workspace/saved-workspace-header";
import { DoctorDirectoryView } from "@/features/workspace/doctor-directory";
import "@/features/workspace/live-patients.css";
import "@/features/workspace/foundation.css";

export default async function DoctorDirectoryPage() {
  let access;
  try { access = await requireAccess(await headers(), "patients.read"); }
  catch (error) {
    if (error instanceof AccessError && error.status === 401) redirect("/login");
    if (error instanceof AccessError) return <main className="container"><h1>Access unavailable</h1></main>;
    throw error;
  }
  const canManage = access.isCentral && access.permissions.has("staff.manage");
  const [doctors, branches, staff] = await Promise.all([
    listDoctorDirectory(access),
    canManage ? prisma.branch.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { code: "asc" } }) : Promise.resolve([]),
    canManage ? prisma.staffProfile.findMany({ where: { active: true, user: { active: true, role: { code: "DENTIST" } } }, select: { id: true, branchId: true, user: { select: { name: true } } }, orderBy: { user: { name: "asc" } } }) : Promise.resolve([]),
  ]);
  return <main className="live-patients-page"><SavedWorkspaceHeader permissions={[...access.permissions]} branchId={access.branchId ?? undefined} />
    <div className="foundation-content"><h1>Doctor directory</h1><p>Client-supplied names are directory records. Branches, qualifications, availability, and login accounts require confirmation.</p>
      <DoctorDirectoryView doctors={doctors} branches={branches} staff={staff.map(item => ({ id: item.id, name: item.user.name, branchId: item.branchId }))} canManage={canManage} />
    </div></main>;
}
