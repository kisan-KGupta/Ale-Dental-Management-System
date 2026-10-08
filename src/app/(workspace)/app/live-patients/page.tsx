import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccessError, requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { listPatients } from "@/server/patients/list-patients";
import { LivePatients } from "@/features/workspace/live-patients";

export const metadata: Metadata = { title: "Saved patients" };

export default async function LivePatientsPage() {
  let access;
  try {
    access = await requireAccess(await headers(), "patients.read");
  } catch (error) {
    if (error instanceof AccessError && error.status === 401) {
      redirect("/login");
    }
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

  const [branches, initialPatients] = await Promise.all([
    prisma.branch.findMany({
      where: access.isCentral
        ? { active: true }
        : { id: access.branchId ?? undefined, active: true },
      select: { id: true, name: true, code: true },
      orderBy: { code: "asc" },
    }),
    listPatients(access),
  ]);
  return (
    <LivePatients
      branches={branches}
      initialPatients={initialPatients}
      isCentral={access.isCentral}
      canWrite={access.permissions.has("patients.write")}
      canManageStaff={access.permissions.has("staff.manage")}
      canReadVisits={access.permissions.has("clinical.read")}
      canReadBilling={access.permissions.has("billing.read")}
      canReadReports={access.permissions.has("reports.read")}
    />
  );
}
