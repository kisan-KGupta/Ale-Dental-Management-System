import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { nepalToday } from "@/lib/dates";
import { AccessError, requireAccess } from "@/server/access/access";
import { dashboardQuerySchema, dashboardSummary } from "@/server/dashboard/summary";
import { prisma } from "@/server/db/prisma";
import { LiveDashboard } from "@/features/workspace/live-dashboard";

export const metadata: Metadata = { title: "Saved dashboard" };

export default async function LiveDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ branchId?: string; doctorId?: string }>;
}) {
  const query = await searchParams;
  let access;
  try {
    access = await requireAccess(await headers(), "patients.read", query.branchId);
  } catch (error) {
    if (error instanceof AccessError && error.status === 401) redirect("/login");
    if (error instanceof AccessError) {
      return <main className="container" style={{ paddingBlock: 80 }}><h1>Access unavailable</h1><p>{error.message}</p></main>;
    }
    throw error;
  }
  const input = dashboardQuerySchema.parse({
    date: nepalToday(),
    ...(query.branchId ? { branchId: query.branchId } : {}),
    ...(query.doctorId ? { doctorId: query.doctorId } : {}),
  });
  const [summary, viewer] = await Promise.all([
    dashboardSummary(access, input),
    prisma.user.findUniqueOrThrow({
      where: { id: access.userId },
      select: {
        name: true,
        role: { select: { name: true, code: true } },
        homeBranch: { select: { name: true } },
      },
    }),
  ]);
  return <LiveDashboard
    summary={summary}
    viewer={viewer}
    isCentral={access.isCentral}
    permissions={[...access.permissions]}
    initialDoctorId={query.doctorId}
  />;
}
