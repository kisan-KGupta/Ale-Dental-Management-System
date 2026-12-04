import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccessError, requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { ExpensesWorkspace } from "@/features/workspace/expenses-workspace";
import { UnifiedWorkspaceShell } from "@/features/workspace/unified-shell";

export default async function ExpensesPage() {
  let access;
  try {
    access = await requireAccess(await headers(), "settings.manage");
  } catch (error) {
    if (error instanceof AccessError && error.status === 401)
      redirect("/login");
    throw error;
  }
  if (access.roleCode !== "SUPER_ADMIN")
    return (
      <main className="container" style={{ padding: 40 }}>
        <h1>Access unavailable</h1>
        <p>Expenses is available to Super Admin only.</p>
      </main>
    );
  const [branches, viewer, store] = await Promise.all([
    prisma.branch.findMany({
      where: { active: true },
      select: { id: true, name: true, code: true },
      orderBy: { code: "asc" },
    }),
    prisma.user.findUnique({
      where: { id: access.userId },
      select: { name: true, role: { select: { name: true } } },
    }),
    prisma.expense.findMany({ orderBy: [{ date: "desc" }, { id: "desc" }] }),
  ]);
  return (
    <UnifiedWorkspaceShell
      title="Expenses"
      subtitle="Record and review clinic operating expenses by branch."
      permissions={[...access.permissions]}
      branches={branches}
      isCentral
      viewer={viewer ?? undefined}
    >
      <ExpensesWorkspace
        initial={store.map((row) => ({
          ...row,
          date: row.date.toISOString().slice(0, 10),
          amountPaisa: String(row.amountPaisa),
        }))}
        branches={branches}
      />
    </UnifiedWorkspaceShell>
  );
}
