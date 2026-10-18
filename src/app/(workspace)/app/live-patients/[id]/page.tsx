import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect, notFound } from "next/navigation";
import QRCode from "qrcode";
import { AccessError, requireAccess } from "@/server/access/access";
import { SchedulingError } from "@/server/scheduling/appointments";
import { patientSummary } from "@/server/patients/summary";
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
    summary = await patientSummary(access, id);
  } catch (error) {
    if (error instanceof SchedulingError && error.status === 404) notFound();
    throw error;
  }

  const { patient, appointments, visits } = summary;

  // Query related clinical and financial history
  const [treatmentPlans, prescriptions, invoices, labOrders, viewer, branches] = await Promise.all([
    access.permissions.has("clinical.read")
      ? prisma.treatmentPlan.findMany({
          where: { patientId: id },
          include: { items: true },
          orderBy: { createdAt: "desc" },
          take: 10,
        })
      : Promise.resolve([]),
    access.permissions.has("clinical.read")
      ? prisma.prescription.findMany({
          where: { patientId: id },
          include: { medicines: true, doctor: { include: { user: true } } },
          orderBy: { createdAt: "desc" },
          take: 10,
        })
      : Promise.resolve([]),
    access.permissions.has("billing.read")
      ? prisma.invoice.findMany({
          where: { patientId: id },
          select: {
            id: true,
            reference: true,
            invoiceDate: true,
            status: true,
            totalPaisa: true,
            allocations: { select: { amountPaisa: true } },
          },
          orderBy: { invoiceDate: "desc" },
          take: 10,
        })
      : Promise.resolve([]),
    access.permissions.has("lab.read")
      ? prisma.labOrder.findMany({
          where: { patientId: id },
          select: {
            id: true,
            reference: true,
            status: true,
            requestedAt: true,
            items: { select: { testName: true } },
          },
          orderBy: { requestedAt: "desc" },
          take: 10,
        })
      : Promise.resolve([]),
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
    patient,
    appointments: appointments.map((a) => ({
      id: a.id,
      date: a.date.toISOString().slice(0, 10),
      startTime: a.startTime.toISOString().slice(11, 16),
      status: a.status,
      doctorName: a.doctor.user.name,
    })),
    visits: visits.map((v) => ({
      id: v.id,
      branchId: v.branchId,
      visitDate: v.visitDate.toISOString().slice(0, 10),
      doctorName: v.doctor.user.name,
      status: v.completedAt ? "Completed" : v.startedAt ? "In treatment" : "Waiting",
    })),
    treatmentPlans: treatmentPlans.map((tp) => ({
      id: tp.id,
      status: tp.status,
      createdAt: tp.createdAt.toISOString(),
      items: tp.items.map((it) => ({
        id: it.id,
        procedure: it.procedure,
        tooth: it.toothNumber,
        estimatedPaisa: it.estimatedCostPaisa.toString(),
        status: it.status,
      })),
    })),
    prescriptions: prescriptions.map((p) => ({
      id: p.id,
      createdAt: p.createdAt.toISOString(),
      doctorName: p.doctor.user.name,
      items: p.medicines.map((m) => ({
        id: m.id,
        medicine: m.name,
        dosage: m.dosage,
        frequency: m.frequency,
        durationDays: m.duration,
        instructions: m.instructions ?? "",
      })),
    })),
    invoices: invoices.map((inv) => {
      const paid = inv.allocations.reduce((sum, a) => sum + a.amountPaisa, BigInt(0));
      const outstanding = inv.totalPaisa > paid ? inv.totalPaisa - paid : BigInt(0);
      return {
        id: inv.id,
        reference: inv.reference,
        invoiceDate: inv.invoiceDate.toISOString().slice(0, 10),
        status: inv.status,
        totalPaisa: inv.totalPaisa.toString(),
        paidPaisa: paid.toString(),
        outstandingPaisa: outstanding.toString(),
      };
    }),
    labOrders: labOrders.map((lo) => ({
      id: lo.id,
      reference: lo.reference,
      status: lo.status,
      requestedAt: lo.requestedAt.toISOString(),
      items: lo.items.map((i) => i.testName),
    })),
    qrSvgDataUri: svg ? `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}` : null,
    scanPath,
    permissions: [...access.permissions],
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
