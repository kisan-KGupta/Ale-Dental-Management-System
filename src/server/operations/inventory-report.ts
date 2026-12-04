import { prisma } from "@/server/db/prisma";
import type { AccessContext } from "@/data/contracts/access";
import { assertInventoryAccess } from "./inventory";
import { nepalToday } from "@/lib/dates";

export async function inventoryReport(access: AccessContext) {
  assertInventoryAccess(access);
  return prisma.$transaction(
    async (tx) => {
      const [items, suppliers, receipts, bills, payments, history, balances] =
        await Promise.all([
          tx.inventoryItem.findMany({ orderBy: { name: "asc" } }),
          tx.inventorySupplier.findMany({ orderBy: { name: "asc" } }),
          tx.goodsReceipt.findMany({
            include: { command: true, supplier: true },
            orderBy: { sequence: "desc" },
          }),
          tx.supplierBill.findMany({
            include: {
              payments: true,
              receipt: { include: { command: true } },
            },
            orderBy: { date: "desc" },
          }),
          tx.supplierPayment.findMany({
            include: { command: true, bill: true },
            orderBy: { command: { createdAt: "desc" } },
          }),
          tx.inventoryMovement.findMany({
            include: {
              command: { include: { actor: { select: { name: true } } } },
              patient: { select: { patientNumber: true } },
            },
            orderBy: { command: { createdAt: "desc" } },
          }),
          tx.inventoryMovement.groupBy({
            by: ["branchId", "itemId", "batch", "expiry"],
            _sum: { quantity: true },
          }),
        ]);
      return {
        today: nepalToday(),
        items,
        suppliers,
        receipts: receipts.map((r) => ({
          id: r.id,
          reference: "GR-" + String(r.sequence).padStart(5, "0"),
          delivery: r.reference,
          branchId: r.command.branchId,
          supplier: r.supplier.name,
          date: r.command.date,
          notes: r.command.notes,
        })),
        bills: bills.map((b) => {
          const total = Number(b.subtotal + b.tax - b.discount);
          const paid = Number(
            b.payments.reduce((sum, p) => sum + p.amount, BigInt(0)),
          );
          const status = b.cancelled
            ? "CANCELLED"
            : paid === total
              ? "PAID"
              : paid
                ? "PARTIALLY_PAID"
                : "ENTERED";
          return {
            id: b.id,
            receiptId: b.receiptId,
            branchId: b.receipt.command.branchId,
            number: b.number,
            date: b.date,
            due: b.due,
            total,
            paid,
            status,
            subtotal: Number(b.subtotal),
            tax: Number(b.tax),
            discount: Number(b.discount),
            notes: b.notes,
          };
        }),
        payments: payments.map((p) => ({
          id: p.id,
          billId: p.billId,
          number: p.bill.number,
          branchId: p.command.branchId,
          date: p.command.date,
          method: p.method,
          amount: Number(p.amount),
          notes: p.command.notes,
        })),
        history: history.map((m) => ({
          id: m.id,
          source: m.commandId,
          branchId: m.branchId,
          itemId: m.itemId,
          batch: m.batch,
          expiry: m.expiry,
          quantity: m.quantity,
          kind: m.command.kind,
          date: m.command.date,
          time: m.command.createdAt.toISOString(),
          actor: m.command.actor.name,
          notes: m.command.notes,
          reason: m.reason,
          patient: m.patient?.patientNumber,
          treatment: m.treatment,
        })),
        balances: balances.map((b) => ({
          branchId: b.branchId,
          itemId: b.itemId,
          batch: b.batch,
          expiry: b.expiry,
          quantity: b._sum.quantity ?? 0,
        })),
      };
    },
    { isolationLevel: "RepeatableRead" },
  );
}
export type InventoryReport = Awaited<ReturnType<typeof inventoryReport>>;
