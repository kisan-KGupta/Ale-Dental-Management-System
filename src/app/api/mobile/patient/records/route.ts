import { prisma } from "@/server/db/prisma";
import { mobileErrorResponse, requirePatientSession } from "@/server/mobile/patient-auth";
import { listDispenseItems } from "@/server/clinical/dispense-store";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const session = await requirePatientSession(request.headers);

    const [followUps, prescriptions, labOrders, invoices, dispenseItems] = await Promise.all([
      prisma.followUp.findMany({
        where: { patientId: session.patientId },
        orderBy: { date: "desc" },
        take: 25,
        select: {
          id: true,
          reason: true,
          instructions: true,
          date: true,
          status: true,
          branch: { select: { name: true } },
          doctor: { select: { user: { select: { name: true } } } },
        },
      }),
      prisma.prescription.findMany({
        where: { patientId: session.patientId },
        orderBy: { date: "desc" },
        take: 25,
        select: {
          id: true,
          date: true,
          notes: true,
          branch: { select: { name: true } },
          doctor: { select: { user: { select: { name: true } } } },
          medicines: {
            select: {
              id: true,
              name: true,
              dosage: true,
              frequency: true,
              duration: true,
            },
          },
        },
      }),
      prisma.labOrder.findMany({
        where: {
          patientId: session.patientId,
          status: { in: ["RELEASED", "VERIFIED", "RESULTS_ENTERED", "IN_PROGRESS", "REQUESTED"] },
        },
        orderBy: { requestedAt: "desc" },
        take: 25,
        select: {
          id: true,
          reference: true,
          status: true,
          requestedAt: true,
          releasedAt: true,
          branch: { select: { name: true } },
          items: {
            select: {
              id: true,
              testName: true,
              unit: true,
              results: {
                orderBy: { revision: "desc" },
                take: 1,
                select: { value: true, flag: true },
              },
            },
          },
        },
      }),
      prisma.invoice.findMany({
        where: { patientId: session.patientId, status: { not: "VOID" } },
        orderBy: { invoiceDate: "desc" },
        take: 25,
        select: {
          id: true,
          reference: true,
          invoiceDate: true,
          status: true,
          category: true,
          totalPaisa: true,
          allocations: { select: { amountPaisa: true } },
          lines: { select: { description: true }, take: 2 },
        },
      }),
      listDispenseItems(null, "ALL").catch(() => []),
    ]);

    const patientDispenseCards = dispenseItems
      .filter((d) => d.patientId === session.patientId)
      .map((d) => ({
        id: d.id,
        date: d.createdAt.slice(0, 10),
        doctorName: d.doctorName,
        branchName: d.branchName ?? "Ale Dental Clinic",
        notes: d.clinicalNotes ?? d.cardPhotoCaption ?? null,
        cardPhotoUrl: d.cardPhotoUrl ?? null,
        medicines: d.medicines ?? [],
      }));

    return Response.json(
      {
        followUps: followUps.map((f) => ({
          id: f.id,
          reason: f.reason,
          instructions: f.instructions,
          date: f.date.toISOString().slice(0, 10),
          status: f.status,
          branchName: f.branch.name,
          doctorName: f.doctor.user.name,
        })),
        prescriptions: [
          ...patientDispenseCards,
          ...prescriptions.map((p) => ({
            id: p.id,
            date: p.date.toISOString().slice(0, 10),
            doctorName: p.doctor.user.name,
            branchName: p.branch.name,
            notes: p.notes,
            cardPhotoUrl: null,
            medicines: p.medicines,
          })),
        ],
        labReports: labOrders.map((o) => ({
          id: o.id,
          reference: o.reference,
          status: o.status,
          date: (o.releasedAt ?? o.requestedAt).toISOString().slice(0, 10),
          branchName: o.branch.name,
          testSummary: o.items.map((i) => i.testName).join(", ") || "Laboratory Investigation",
          items: o.items.map((i) => ({
            id: i.id,
            testName: i.testName,
            unit: i.unit,
            resultValue: i.results[0]?.value ?? null,
            flag: i.results[0]?.flag ?? null,
          })),
        })),
        bills: invoices.map((inv) => {
          const totalPaisa = Number(inv.totalPaisa);
          const paidPaisa = inv.allocations.reduce((sum, a) => sum + Number(a.amountPaisa), 0);
          const duePaisa = Math.max(0, totalPaisa - paidPaisa);
          return {
            id: inv.id,
            reference: inv.reference,
            date: inv.invoiceDate.toISOString().slice(0, 10),
            status: duePaisa === 0 ? "PAID" : paidPaisa > 0 ? "PARTIAL" : inv.status,
            summary: inv.lines.map((l) => l.description).join(" · ") || inv.category,
            totalNpr: Math.round(totalPaisa / 100),
            paidNpr: Math.round(paidPaisa / 100),
            dueNpr: Math.round(duePaisa / 100),
          };
        }),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return mobileErrorResponse(error);
  }
}
