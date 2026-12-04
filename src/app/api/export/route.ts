import { csvCell } from "@/lib/csv";
import { requireAccess } from "@/server/access/access";
import { errorResponse } from "@/server/http/errors";
import { prisma } from "@/server/db/prisma";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const entity = url.searchParams.get("entity") ?? "patients";
    const format = url.searchParams.get("format") ?? "csv";
    const branchId = url.searchParams.get("branchId") ?? undefined;

    // Check read access
    if (!["patients", "appointments", "billing", "lab", "catalogue"].includes(entity)) {
      return Response.json({ error: "Unknown export entity." }, { status: 400 });
    }
    let permission = "patients.read";
    if (entity === "appointments") permission = "appointments.read";
    else if (entity === "billing") permission = "billing.read";
    else if (entity === "lab" || entity === "catalogue") permission = "lab.read";

    const access = await requireAccess(request.headers, permission, branchId);

    let rows: Record<string, unknown>[] = [];

    if (entity === "patients") {
      const records = await prisma.patient.findMany({
        where: access.branchId ? { registrations: { some: { branchId: access.branchId } } } : {},
        select: {
          patientNumber: true,
          name: true,
          phone: true,
          gender: true,
          createdAt: true,
          registrations: {
            where: { branchId: access.branchId ?? undefined, branch: { active: true } },
            select: {
              registerNumber: true,
              branch: { select: { name: true, code: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 2500,
      });

      rows = records.map((r) => ({
        "Patient ID": r.patientNumber,
        Name: r.name,
        Phone: r.phone ?? "",
        Gender: r.gender ?? "",
        "Registered Date": r.createdAt.toISOString().slice(0, 10),
        "Branch Registers": r.registrations.map((reg) => `${reg.branch.name} (${reg.registerNumber})`).join("; "),
      }));
    } else if (entity === "catalogue" || entity === "lab") {
      const tests = await prisma.labTest.findMany({
        where: access.branchId ? { branchId: access.branchId } : {},
        select: {
          name: true,
          department: true,
          pricePaisa: true,
          sampleType: true,
          unit: true,
          referenceRange: true,
          method: true,
          branch: { select: { name: true } },
        },
        orderBy: [{ department: "asc" }, { name: "asc" }],
      });

      rows = tests.map((t) => ({
        "Test Name": t.name,
        Department: t.department,
        "Price (NPR)": t.pricePaisa !== null ? Number(t.pricePaisa) / 100 : "Unconfigured",
        "Sample Type": t.sampleType ?? "",
        Unit: t.unit ?? "",
        "Reference Range": t.referenceRange ?? "",
        Method: t.method ?? "",
        Branch: t.branch.name,
      }));
    } else if (entity === "billing") {
      const invoices = await prisma.invoice.findMany({
        where: access.branchId ? { branchId: access.branchId } : {},
        select: {
          reference: true,
          category: true,
          subtotalPaisa: true,
          discountPaisa: true,
          totalPaisa: true,
          status: true,
          createdAt: true,
          registration: {
            select: {
              patient: { select: { name: true, patientNumber: true } },
            },
          },
          branch: { select: { name: true } },
          allocations: {
            select: { amountPaisa: true },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 500,
      });

      rows = invoices.map((inv) => {
        const paidPaisa = inv.allocations.reduce((sum, a) => sum + Number(a.amountPaisa), 0);
        return {
          "Invoice Reference": inv.reference,
          Category: inv.category,
          Patient: `${inv.registration.patient.name} (${inv.registration.patient.patientNumber})`,
          "Subtotal (NPR)": Number(inv.subtotalPaisa) / 100,
          "Discount (NPR)": Number(inv.discountPaisa) / 100,
          "Total (NPR)": Number(inv.totalPaisa) / 100,
          "Paid (NPR)": paidPaisa / 100,
          Status: inv.status,
          Date: inv.createdAt.toISOString().slice(0, 10),
          Branch: inv.branch.name,
        };
      });
    } else {
      // Appointments
      const appointments = await prisma.appointment.findMany({
        where: access.branchId ? { branchId: access.branchId } : {},
        select: {
          id: true,
          startTime: true,
          endTime: true,
          status: true,
          registration: {
            select: {
              patient: { select: { name: true, patientNumber: true } },
            },
          },
          doctor: { select: { user: { select: { name: true } } } },
          branch: { select: { name: true } },
        },
        orderBy: { startTime: "desc" },
        take: 500,
      });

      rows = appointments.map((apt) => ({
        "Appointment ID": apt.id,
        Patient: `${apt.registration.patient.name} (${apt.registration.patient.patientNumber})`,
        Doctor: apt.doctor.user.name,
        "Start Time": apt.startTime.toISOString(),
        "End Time": apt.endTime.toISOString(),
        Status: apt.status,
        Branch: apt.branch.name,
      }));
    }

    await prisma.auditEvent.create({
      data: { actorId: access.userId, branchId: access.branchId, action: "data.exported", subject: entity, subjectId: crypto.randomUUID() },
    });
    if (format === "json") {
      return new Response(JSON.stringify(rows, null, 2), {
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "private, no-store",
          "Content-Disposition": `attachment; filename="ale-dental-${entity}.json"`,
        },
      });
    }

    // Default CSV
    const headersList = rows.length > 0 ? Object.keys(rows[0]) : [];
    const csvLines = [
      headersList.map(csvCell).join(","),
      ...rows.map((row) => headersList.map((key) => csvCell(row[key])).join(",")),
    ];

    return new Response(csvLines.join("\r\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Cache-Control": "private, no-store",
          "Content-Disposition": `attachment; filename="ale-dental-${entity}.csv"`,
      },
    });
  } catch (err) {
    return errorResponse(err);
  }
}
