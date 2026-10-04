import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccessError, requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { LiveStaff } from "@/features/workspace/live-staff";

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
  const [roles, branches] = await Promise.all([
    prisma.role.findMany({
      where: { active: true, ...(access.isCentral ? {} : { scope: "BRANCH" }) },
      select: { code: true, name: true, scope: true },
      orderBy: { name: "asc" },
    }),
    prisma.branch.findMany({
      where: access.isCentral
        ? { active: true }
        : { id: access.branchId ?? undefined, active: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);
  return <LiveStaff roles={roles} branches={branches} />;
}
