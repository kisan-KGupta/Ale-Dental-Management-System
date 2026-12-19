import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { loadSystemSettings } from "@/server/settings/settings";
import { formatDate, nepalToday } from "@/lib/dates";
import { DirectLab } from "./report";
import { z } from "zod";

const input = z.object({
  kind: z.enum(["Staff", "Community"]),
  name: z.string().trim().min(2).max(100),
  age: z.coerce.number().int().min(0).max(130),
  address: z.string().trim().max(200),
  rows: z
    .array(
      z.object({
        id: z.string().min(1),
        value: z.string().trim().min(1).max(200),
      }),
    )
    .min(1)
    .max(100),
});
const saved = input.extend({
  rows: z.array(
    z.object({
      name: z.string(),
      panel: z.string().optional(),
      department: z.string(),
      value: z.string(),
      unit: z.string().nullable(),
      referenceRange: z.string().nullable(),
    }),
  ),
});
async function authorize(branchId: string) {
  const access = await requireAccess(
    await headers(),
    ["lab.result", "lab.write"],
    branchId,
  );
  if (
    !access.permissions.has("lab.read") ||
    !branchId ||
    access.branchId !== branchId
  )
    notFound();
  return access;
}
async function submit(branchId: string, form: FormData) {
  "use server";
  const access = await authorize(branchId);
  const testIds = form.getAll("test").map(String);
  const result = input.safeParse({
    ...Object.fromEntries(form),
    rows: testIds.map((id) => ({ id, value: form.get("value-" + id) })),
  });
  if (!result.success || !form.get("age"))
    return "Enter a name, age and a result for each selected test.";
  const tests = await prisma.labTest.findMany({
    where: {
      branchId,
      branch: { active: true },
      active: true,
      id: { in: testIds },
    },
    select: {
      id: true,
      name: true,
      department: true,
      unit: true,
      referenceRange: true,
    },
  });
  if (tests.length !== testIds.length)
    return "The catalogue changed. Refresh and select the tests again.";
  const panels = await prisma.labPanel.findMany({
    where: {
      branchId,
      active: true,
      id: { in: form.getAll("panel").map(String) },
    },
    select: { name: true, tests: { select: { labTestId: true } } },
  });
  const payload = {
    ...result.data,
    rows: result.data.rows.map((row) => {
      const panel = panels.find(
        (p) =>
          p.tests.some((t) => t.labTestId === row.id) &&
          p.tests.every((t) => testIds.includes(t.labTestId)),
      );
      return {
        ...tests.find((t) => t.id === row.id)!,
        ...(panel ? { panel: panel.name } : {}),
        value: row.value,
      };
    }),
  };
  const report = await prisma.$transaction(async (tx) => {
    const record = await tx.directLabReport.create({
      data: { branchId, actorId: access.userId, payload },
    });
    await tx.auditEvent.create({
      data: {
        branchId,
        actorId: access.userId,
        action: "lab.direct_report_created",
        subject: "direct-lab-report",
        subjectId: record.id,
      },
    });
    return record;
  });
  redirect(
    "/app/live-lab/direct?branchId=" +
      encodeURIComponent(branchId) +
      "&id=" +
      report.id,
  );
}
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ branchId: string; id?: string }>;
}) {
  const { branchId, id } = await searchParams;
  if (!branchId) notFound();
  await authorize(branchId);
  const branch = await prisma.branch.findFirst({
    where: { id: branchId, active: true },
    select: { name: true },
  });
  if (!branch) notFound();
  const query = "?branchId=" + encodeURIComponent(branchId);
  const date = (d: Date) => formatDate(nepalToday(d));
  const record = id
    ? await prisma.directLabReport.findFirst({ where: { branchId, id } })
    : null;
  if (id && !record) notFound();
  const tests = record
    ? []
    : await prisma.labTest.findMany({
        where: { branchId, active: true },
        select: { id: true, name: true, department: true, unit: true },
        orderBy: [{ department: "asc" }, { name: "asc" }],
      });
  const panels = record
    ? []
    : await prisma.labPanel.findMany({
        where: {
          branchId,
          active: true,
          tests: { some: {}, every: { labTest: { active: true } } },
        },
        select: {
          id: true,
          name: true,
          tests: { orderBy: { position: "asc" }, select: { labTestId: true } },
        },
        orderBy: { name: "asc" },
      });
  const recent = record
    ? []
    : await prisma.directLabReport.findMany({
        where: { branchId },
        orderBy: { createdAt: "desc" },
        take: 50,
      });
  return (
    <main className="direct-lab">
      <nav className="no-print">
        <Link href={"/app/live-lab" + query}>← Laboratory</Link> ·{" "}
        <Link href={"/app/live-lab/direct" + query}>New direct entry</Link> ·{" "}
        {branch.name}
      </nav>
      <DirectLab
        panels={panels}
        branch={branch.name}
        submit={submit.bind(null, branchId)}
        tests={tests}
        report={
          record
            ? {
                ...saved.parse(record.payload),
                id: record.id,
                date: date(record.createdAt),
                signature: (await loadSystemSettings()).laboratory
                  .signatureImage,
              }
            : null
        }
      />
      {!record && (
        <section>
          <h2>Recent direct reports</h2>
          {recent.map((r) => (
            <p key={r.id}>
              <Link href={query + "&id=" + r.id}>
                {date(r.createdAt)} · {saved.parse(r.payload).name} ·{" "}
                {r.id.slice(0, 8)}
              </Link>
            </p>
          ))}
        </section>
      )}
    </main>
  );
}
