import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect, notFound } from "next/navigation";
import QRCode from "qrcode";
import { AccessError, requireAccess } from "@/server/access/access";
import { SchedulingError } from "@/server/scheduling/appointments";
import { patientFullProfile } from "@/server/patients/summary";
import { prisma } from "@/server/db/prisma";
import { UnifiedWorkspaceShell } from "@/features/workspace/unified-shell";
import { PatientProfileView } from "@/features/workspace/patient-profile-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  return { title: `Patient Profile · ${id}` };
}

export default async function PatientSummaryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let access;
  try {
    access = await requireAccess(await headers(), "patients.read");
  } catch (error) {
    if (error instanceof AccessError && error.status === 401) redirect("/login");
    throw error;
  }

  let summary;
  try {
    summary = await patientFullProfile(access, id);
  } catch (error) {
    if (error instanceof SchedulingError && error.status === 404) notFound();
    throw error;
  }

  const { patient } = summary;
  const [viewer, branches] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: access.userId },
      select: { name: true, role: { select: { name: true } } },
    }),
    prisma.branch.findMany({
      where: access.isCentral ? { active: true } : { id: access.branchId ?? undefined, active: true },
      select: { id: true, name: true, code: true },
      orderBy: { code: "asc" },
    }),
  ]);

  const scanPath = `/patients/scan/${patient.qrToken}`;
  const baseUrl = process.env.BETTER_AUTH_URL;
  const svg = baseUrl
    ? await QRCode.toString(new URL(scanPath, baseUrl).toString(), {
        type: "svg",
        errorCorrectionLevel: "M",
        margin: 4,
      })
    : null;

  const profileData = {
    ...summary,
    qrSvgDataUri: svg ? `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}` : null,
    scanPath,
    permissions: [...access.permissions],
    canLinkPhone: access.permissions.has("patients.write") && (access.isCentral || ["RECEPTIONIST", "BRANCH_ADMIN"].includes(access.roleCode)),
  };

  return (
    <UnifiedWorkspaceShell
      title={patient.name}
      subtitle={`Unified Patient Profile · ID ${patient.patientNumber}`}
      breadcrumb={[
        { label: "Patients", href: "/app/live-patients" },
        { label: patient.name },
      ]}
      permissions={[...access.permissions]}
      branches={branches}
      currentBranchId={access.branchId ?? branches[0]?.id ?? ""}
      isCentral={access.isCentral}
      viewer={viewer}
    >
      <PatientProfileView data={profileData} />
    </UnifiedWorkspaceShell>
  );
}
