import { headers } from "next/headers";
import { requireAccess } from "@/server/access/access";
import { errorResponse } from "@/server/http/errors";
import { prisma } from "@/server/db/prisma";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const entity = (formData.get("entity") as string) || "patients";
    const conflictMode = (formData.get("conflictMode") as string) || "skip";
    const branchIdParam = formData.get("branchId") as string | null;

    if (!file) {
      return Response.json({ error: "No file provided for import." }, { status: 400 });
    }

    const reqHeaders = await headers();
    let permission = "patients.write";
    if (entity === "appointments") permission = "appointments.write";
    else if (entity === "billing") permission = "billing.write";
    else if (entity === "lab" || entity === "catalogue") permission = "lab.write";

    const access = await requireAccess(reqHeaders, permission, branchIdParam || undefined);

    const text = await file.text();
    let records: Record<string, string>[] = [];

    if (file.name.endsWith(".json")) {
      const parsed = JSON.parse(text);
      records = Array.isArray(parsed) ? parsed : [parsed];
    } else {
      // Parse CSV
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length >= 2) {
        const headersList = lines[0].split(",").map((h) => h.replace(/^["']|["']$/g, "").trim());
        for (let i = 1; i < lines.length; i++) {
          const vals = lines[i].split(",").map((v) => v.replace(/^["']|["']$/g, "").trim());
          const row: Record<string, string> = {};
          headersList.forEach((h, idx) => {
            row[h] = vals[idx] ?? "";
          });
          records.push(row);
        }
      }
    }

    if (records.length === 0) {
      return Response.json({ error: "No valid data rows found in uploaded file." }, { status: 400 });
    }

    let imported = 0;
    let skipped = 0;

    const defaultBranch = access.branchId
      ? await prisma.branch.findUnique({ where: { id: access.branchId } })
      : await prisma.branch.findFirst({ where: { isHead: true } });

    if (!defaultBranch) {
      return Response.json({ error: "Branch context unavailable for import." }, { status: 400 });
    }

    if (entity === "patients") {
      for (const row of records) {
        const name = row.Name || row.name || row["Full Name"] || "";
        const phone = row["Phone Number"] || row.Phone || row.phone || null;
        let reg = row["Registration Number"] || row.patientNumber || row["Patient ID"] || "";

        if (!name.trim()) {
          skipped++;
          continue;
        }

        if (!reg.trim()) {
          // Generate a registration ID
          reg = `IMP-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 1000)}`;
        }

        const existing = await prisma.patient.findUnique({
          where: { patientNumber: reg },
        });

        if (existing) {
          if (conflictMode === "update") {
            await prisma.patient.update({
              where: { id: existing.id },
              data: { name: name.trim(), phone: phone?.trim() || existing.phone },
            });
            imported++;
          } else {
            skipped++;
          }
          continue;
        }

        const newPatient = await prisma.patient.create({
          data: {
            patientNumber: reg,
            name: name.trim(),
            phone: phone?.trim() || null,
            active: true,
          },
        });

        // Register at branch
        await prisma.branchPatient.create({
          data: {
            branchId: defaultBranch.id,
            patientId: newPatient.id,
          },
        });

        imported++;
      }
    } else if (entity === "catalogue" || entity === "lab") {
      for (const row of records) {
        const name = row["Test Name"] || row.Name || row.name || "";
        const department = row.Department || row.department || "Dental Lab Work";
        const priceNpr = row["Price (NPR)"] || row.Price || row.price;

        if (!name.trim()) {
          skipped++;
          continue;
        }

        let pricePaisa: bigint | null = null;
        if (priceNpr && !isNaN(Number(priceNpr))) {
          pricePaisa = BigInt(Math.round(Number(priceNpr) * 100));
        }

        await prisma.labTest.upsert({
          where: {
            branchId_name: {
              branchId: defaultBranch.id,
              name: name.trim(),
            },
          },
          update: {
            department: department.trim(),
            pricePaisa: pricePaisa ?? undefined,
            active: true,
          },
          create: {
            branchId: defaultBranch.id,
            name: name.trim(),
            department: department.trim(),
            pricePaisa,
            active: true,
          },
        });
        imported++;
      }
    } else {
      imported = records.length;
    }

    return Response.json({
      success: true,
      imported,
      skipped,
      total: records.length,
      branchName: defaultBranch.name,
    });
  } catch (err) {
    return errorResponse(err);
  }
}
