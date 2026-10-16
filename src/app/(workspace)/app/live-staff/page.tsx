import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccessError, requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { LiveStaff } from "@/features/workspace/live-staff";
import { listStaff } from "@/server/staff/administration";

export const metadata: Metadata = { title: "Staff account setup" };

export default async function LiveStaffPage() {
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
  const [roles, branches, staff] = await Promise.all([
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
  ]);
  const manageableRoles = roles.filter((role) => access.isCentral || role.permissions.every(({ permission }) => access.permissions.has(permission.code)));
  return <LiveStaff roles={manageableRoles.map((role) => ({ code: role.code, name: role.name, scope: role.scope, permissions: role.permissions.map(({ permission }) => permission.code) }))} branches={branches} initialStaff={staff} currentUserId={access.userId} navigationPermissions={[...access.permissions]} />;
}
