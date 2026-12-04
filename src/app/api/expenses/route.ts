import { z } from "zod";
import { AccessError, requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { errorResponse } from "@/server/http/errors";
import { expenseCategories } from "@/lib/expenses";

const input = z
  .object({
    id: z.string().min(1).max(100).optional(),
    createKey: z.uuid().optional(),
    branchId: z.string().min(1).max(100),
    date: z.iso.date(),
    category: z.enum(expenseCategories),
    description: z.string().trim().min(1).max(500),
    amount: z.string().regex(/^\d{1,10}(?:\.\d{1,2})?$/),
    paidBy: z.string().trim().max(120),
  })
  .strict();

export async function POST(request: Request) {
  try {
    const access = await requireAccess(request.headers, "settings.manage");
    if (access.roleCode !== "SUPER_ADMIN")
      throw new AccessError(403, "Super Admin access required.");
    const { id, createKey, amount, date, ...values } = input.parse(await request.json());
    const [whole, fraction = ""] = amount.split(".");
    const amountPaisa =
      BigInt(whole) * BigInt(100) + BigInt(fraction.padEnd(2, "0"));
    if (amountPaisa <= BigInt(0))
      return Response.json(
        { error: "Enter a positive expense amount." },
        { status: 400 },
      );
    const row = await prisma.$transaction(async (tx) => {
      if (
        !(await tx.branch.findFirst({
          where: { id: values.branchId, active: true },
        }))
      )
        throw new AccessError(403, "Choose an active branch.");
      const data = {
        ...values,
        date: new Date(date + "T00:00:00Z"),
        amountPaisa,
      };
      if (!id && createKey) {
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${createKey}))::text`;
        const existing = await tx.expense.findUnique({ where: { id: createKey } });
        if (existing) {
          if (existing.date.getTime() !== data.date.getTime() || existing.branchId !== values.branchId || existing.category !== values.category || existing.description !== values.description || existing.paidBy !== values.paidBy || existing.amountPaisa !== amountPaisa) throw new Error("Expense retry does not match the recorded entry.");
          return existing;
        }
      }
      const expense = id
        ? await tx.expense.update({ where: { id }, data })
        : await tx.expense.create({ data: { ...data, id: createKey } });
      await tx.auditEvent.create({
        data: {
          actorId: access.userId,
          branchId: values.branchId,
          subject: "expense",
          subjectId: expense.id,
          action: id ? "expense.updated" : "expense.created",
        },
      });
      return expense;
    });
    return Response.json({
      expense: { ...row, date, amountPaisa: row.amountPaisa.toString() },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
