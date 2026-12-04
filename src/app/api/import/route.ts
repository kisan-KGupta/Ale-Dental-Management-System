import { boundedBody } from "@/server/http/bounded-body";
import { requireAccess } from "@/server/access/access";
import { errorResponse } from "@/server/http/errors";
import { prisma } from "@/server/db/prisma";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const origin = request.headers.get("origin");
    if (request.headers.get("sec-fetch-site") === "cross-site" || (origin && origin !== new URL(process.env.BETTER_AUTH_URL || request.url).origin)) {
      return Response.json({ error: "Upload from the clinic workspace." }, { status: 403 });
    }
    await requireAccess(request.headers, ["patients.write", "lab.write"]);
    const body = await boundedBody(request, 25 * 1024 * 1024 + 65536);
    let formData: FormData;
    try {
      formData = await new Response(body, { headers: { "Content-Type": request.headers.get("content-type") ?? "" } }).formData();
    } catch {
      return Response.json({ error: "Invalid import form." }, { status: 400 });
    }
    const file = formData.get("file") as File | null;
    const entity = (formData.get("entity") as string) || "patients";
    const conflictMode = (formData.get("conflictMode") as string) || "skip";
    const branchIdParam = formData.get("branchId") as string | null;

    if (!(file instanceof File)) {
      return Response.json({ error: "No file provided for import." }, { status: 400 });
    }

    if (!["patients", "catalogue", "lab"].includes(entity) || !/\.(csv|txt|json)$/i.test(file.name)) return Response.json({ error: "Unsupported import destination or file type." }, { status: 400 });
    if (file.size > 25 * 1024 * 1024) return Response.json({ error: "File is too large." }, { status: 413 });
    const permission = entity === "patients" ? "patients.write" : "lab.write";
    const access = await requireAccess(request.headers, permission, branchIdParam || undefined);

    const text = await file.text();
    let records: Record<string, string>[] = [];

    if (file.name.toLowerCase().endsWith(".json")) {
      const parsed = JSON.parse(text);
      records = Array.isArray(parsed) ? parsed : [parsed];
    } else {
      // Parse CSV
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length > 10001) return Response.json({ error: "Upload up to 10,000 rows." }, { status: 400 });
      if (lines.length >= 2) {
        const headersList = lines[0].split(",").map((h) => h.replace(/^["']|["']$/g, "").trim());
        for (let i = 1; i < lines.length; i++) {
          const vals = lines[i].split(",").map((v) => v.replace(/^["']|["']$/g, "").trim());
          const row: Record<string, string> = Object.create(null);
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

    if (records.length > 10000 || records.some((row) => !row || typeof row !== "object" || Array.isArray(row) || Object.values(row).some((v) => typeof v !== "string" && typeof v !== "number"))) {
      return Response.json({ error: "Upload up to 10,000 rows of text or numeric fields." }, { status: 400 });
    }
    records = records.map((row) => Object.fromEntries(Object.entries(row).map(([key, value]) => [key, String(value)])));
    let imported = 0;
    let skipped = 0;

    const defaultBranch = access.branchId
      ? await prisma.branch.findUnique({ where: { id: access.branchId } })
      : await prisma.branch.findFirst({ where: { isHead: true, active: true } });

    if (!defaultBranch?.active) {
      return Response.json({ error: "Branch context unavailable for import." }, { status: 400 });
    }

    const auditSubject = { actorId: access.userId, branchId: defaultBranch.id, subject: entity, subjectId: crypto.randomUUID() };
    await prisma.auditEvent.create({ data: { ...auditSubject, action: "data.import_started" } });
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
          select: { id: true },
        });

        if (existing) {
          if (conflictMode === "update") {
            const result = await prisma.patient.updateMany({
              where: { id: existing.id, registrations: { some: { branchId: defaultBranch.id } } },
              data: { name: name.trim(), phone: phone?.trim() || undefined },
            });
            imported += result.count;
            skipped += 1 - result.count;
          } else {
            skipped++;
          }
          continue;
        }

        await prisma.patient.create({
          data: {
            patientNumber: reg,
            name: name.trim(),
            phone: phone?.trim() || null,
            active: true,
            registrations: { create: { branchId: defaultBranch.id } },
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
    }

    await prisma.auditEvent.create({ data: { ...auditSubject, action: "data.import_completed" } });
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
