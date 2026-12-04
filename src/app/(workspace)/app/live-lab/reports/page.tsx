import { Printer } from "lucide-react";
import "./register.css";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { AccessError, requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { listPrintableOrders } from "@/server/lab/orders";
import { UnifiedWorkspaceShell } from "@/features/workspace/unified-shell";
import "@/features/workspace/operations.css";

export default async function ReportRegister({
  searchParams,
}: {
  searchParams: Promise<{ branchId?: string; q?: string; page?: string }>;
}) {
  const query = await searchParams;
  let access;
  try {
    access = await requireAccess(await headers(), "lab.read", query.branchId);
  } catch (error) {
    if (error instanceof AccessError && error.status === 401)
      redirect("/login");
    if (error instanceof AccessError) notFound();
    throw error;
  }
  const [branches, viewer] = await Promise.all([
    prisma.branch.findMany({
      where: {
        active: true,
        ...(!access.isCentral && { id: access.branchId! }),
      },
      select: { id: true, name: true, code: true },
      orderBy: [{ isHead: "desc" }, { code: "asc" }],
    }),
    prisma.user.findUniqueOrThrow({
      where: { id: access.userId },
      select: { name: true, role: { select: { name: true } } },
    }),
  ]);
  const branchId = access.branchId ?? branches[0]?.id ?? "";
  const search = query.q?.trim().slice(0, 120) || "";
  const page = Math.min(
    1000000,
    Math.max(1, parseInt(query.page || "1", 10) || 1),
  );
  const rows = branchId
    ? await listPrintableOrders(access, branchId, search, page)
    : [];
  const pageLink = (number: number) =>
    "/app/live-lab/reports?" +
    new URLSearchParams({ branchId, q: search, page: String(number) });
  return (
    <UnifiedWorkspaceShell
      title="Lab Report Print"
      subtitle="Find a completed investigation and print the patient’s test results."
      branches={branches}
      currentBranchId={branchId}
      viewer={viewer}
      permissions={[...access.permissions]}
      isCentral={access.isCentral}
    >
      <section className="operations-card report-register" aria-label="Completed reports">
        <form className="report-search" action="/app/live-lab/reports">
          <input type="hidden" name="branchId" value={branchId} />
          <label>
            Find a report
            <input
              placeholder="Patient name, patient number or report reference"
              name="q"
              type="search"
              maxLength={120}
              defaultValue={search}
            />
          </label>
          <button className="operations-primary">Search reports</button>
          {search && <Link href={"/app/live-lab/reports?branchId=" + encodeURIComponent(branchId)}>Clear search</Link>}
        </form>
        <h2>{search ? "Search results" : "Completed reports"}</h2>
        {rows.length ? (
          <div className="operations-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Report reference</th>
                  <th>Order date</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 50).map((row) => (
                  <tr key={row.id}>
                    <td><strong>{row.registration.patient.name}</strong><small>{row.registration.patient.patientNumber}</small></td>
                    <td>{row.reference}</td>
                    <td>
                      {row.requestedAt.toLocaleDateString("en-GB", {
                        timeZone: "Asia/Kathmandu",
                      })}
                    </td>
                    <td>
                      <Link className="report-print-link" href={"/app/live-lab/reports/" + row.id}>
                        <Printer size={15} aria-hidden="true" />
                        Print lab report
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>
            {search
              ? "No completed reports match your search."
              : "No completed reports on this page. Laboratory staff can finalize a report in Result Entry after saving all findings."}
          </p>
        )}
        <nav aria-label="Report pages">
          {page > 1 && <Link href={pageLink(page - 1)}>Previous page</Link>}{" "}
          {rows.length > 50 && <Link href={pageLink(page + 1)}>Next page</Link>}
        </nav>
      </section>
    </UnifiedWorkspaceShell>
  );
}
