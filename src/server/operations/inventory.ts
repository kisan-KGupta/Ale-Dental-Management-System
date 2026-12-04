import { createHash } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { AccessError, type AccessContext } from "@/data/contracts/access";
import { Prisma } from "@/generated/prisma/client";
import { parseNpr, paymentMethods } from "@/lib/money";
import { nepalToday } from "@/lib/dates";

export class InventoryError extends Error {}
const id = z.string().trim().min(1).max(120);
const text = z.string().trim().max(300).default("");
const date = z.iso.date();
const optionalDate = date.or(z.literal("")).default("");
const quantity = z.number().int().min(0).max(1_000_000);
const money = z.string().transform((value, ctx) => {
  const paisa = parseNpr(value);
  if (paisa === null) {
    ctx.addIssue({
      code: "custom",
      message: "Enter a valid NPR amount with up to two decimals.",
    });
    return z.NEVER;
  }
  return paisa;
});
const lot = z.object({ itemId: id, batch: text, expiry: optionalDate });
const billFields = z.object({
  number: id,
  date,
  due: optionalDate,
  subtotal: money,
  tax: money,
  discount: money,
  notes: text,
  paid: money.default(0),
  method: z.enum(paymentMethods).default("Cash"),
});
const base = z.object({ requestId: z.uuid(), branchId: id, date, notes: text });
const inputSchema = z.discriminatedUnion("action", [
  base.extend({
    action: z.literal("item"),
    itemId: id.optional(),
    name: id,
    category: id,
    unit: id,
    brand: text,
    minimum: quantity,
    active: z.boolean(),
  }),
  base.extend({ action: z.literal("supplier"), name: id, contact: text }),
  base.extend({
    action: z.literal("receive"),
    supplierId: id,
    reference: text,
    lines: z
      .array(lot.extend({ quantity: quantity.positive() }))
      .min(1)
      .max(100),
    bill: billFields.optional(),
  }),
  base.extend({ action: z.literal("bill"), receiptId: id, bill: billFields }),
  base.extend({
    action: z.literal("payment"),
    billId: id,
    amount: money,
    method: z.enum(paymentMethods),
  }),
  base.extend({ action: z.literal("cancel"), billId: id, notes: id }),
  base.merge(lot).extend({
    action: z.literal("use"),
    quantity: quantity.positive(),
    reason: z.enum([
      "Patient treatment",
      "Damaged",
      "Expired",
      "Internal use",
      "Other",
    ]),
    patientNumber: text,
    treatment: text,
  }),
  base.merge(lot).extend({
    action: z.literal("adjust"),
    expected: quantity,
    actual: quantity,
    reason: z.enum(["Damaged", "Missing", "Counting correction"]),
  }),
  base.merge(lot).extend({
    action: z.literal("transfer"),
    quantity: quantity.positive(),
    toBranchId: id,
  }),
]);
type Tx = Prisma.TransactionClient;
export function assertInventoryAccess(access: AccessContext) {
  if (
    !access.isCentral ||
    access.roleCode !== "SUPER_ADMIN" ||
    !access.permissions.has("settings.manage")
  )
    throw new AccessError(403, "Head Super Admin access is required.");
}
async function saveBill(
  tx: Tx,
  receiptId: string,
  branchId: string,
  commandId: string,
  bill: z.infer<typeof billFields>,
) {
  const receipt = await tx.goodsReceipt.findFirst({
    where: { id: receiptId, command: { branchId } },
    include: { bills: { where: { cancelled: false } } },
  });
  if (!receipt || receipt.bills.length)
    throw new InventoryError("Choose a pending receipt at this branch.");
  const total = bill.subtotal + bill.tax - bill.discount;
  if (total <= 0 || bill.paid > total || (bill.due && bill.due < bill.date))
    throw new InventoryError(
      "Check the bill total, due date and payment amount.",
    );
  const { paid, method, ...values } = bill;
  await tx.supplierBill.create({
    data: {
      ...values,
      id: commandId,
      receiptId,
      supplierId: receipt.supplierId,
    },
  });
  if (paid)
    await tx.supplierPayment.create({
      data: { id: commandId, billId: commandId, amount: paid, method },
    });
}

export async function postInventory(access: AccessContext, raw: unknown) {
  assertInventoryAccess(access);
  const input = inputSchema.parse(raw);
  const { branchId, requestId, date: day, action, notes } = input;
  const fingerprint = createHash("sha256")
    .update(JSON.stringify(input))
    .digest("hex");
  try {
    await prisma.$transaction(async (tx) => {
      // One short write transaction at a time across the clinic, including two-branch transfers.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(24681003)`;
      const previous = await tx.inventoryCommand.findUnique({
        where: { id: requestId },
      });
      if (previous) {
        if (
          previous.fingerprint !== fingerprint ||
          previous.actorId !== access.userId
        )
          throw new InventoryError(
            "This submission identifier was already used.",
          );
        return;
      }
      if (!(await tx.branch.count({ where: { id: branchId, active: true } })))
        throw new InventoryError("Choose an active branch.");
      if (day > nepalToday())
        throw new InventoryError("The posting date cannot be in the future.");
      await tx.inventoryCommand.create({
        data: {
          id: requestId,
          branchId,
          actorId: access.userId,
          date: day,
          notes,
          kind: action,
          fingerprint,
        },
      });
      await tx.auditEvent.create({
        data: {
          actorId: access.userId,
          branchId,
          subject: "inventory",
          subjectId:
            input.action === "cancel"
              ? input.billId
              : input.action === "item"
                ? (input.itemId ?? requestId)
                : requestId,
          action: "inventory." + action,
        },
      });
      switch (input.action) {
        case "supplier":
          await tx.inventorySupplier.create({
            data: { id: requestId, name: input.name, contact: input.contact },
          });
          break;
        case "item": {
          const { name, category, unit, brand, minimum, active } = input;
          const fields = { name, category, unit, brand, minimum, active };
          if (input.itemId) {
            const old = await tx.inventoryItem.findUniqueOrThrow({
              where: { id: input.itemId },
            });
            if (
              old.unit !== unit &&
              (await tx.inventoryMovement.count({ where: { itemId: old.id } }))
            )
              throw new InventoryError(
                "The unit is fixed once stock is recorded.",
              );
            await tx.inventoryItem.update({
              where: { id: old.id },
              data: fields,
            });
          } else
            await tx.inventoryItem.create({
              data: { id: requestId, ...fields },
            });
          break;
        }
        case "receive": {
          const ids = [...new Set(input.lines.map((line) => line.itemId))];
          if (
            (await tx.inventoryItem.count({
              where: { id: { in: ids }, active: true },
            })) !== ids.length
          )
            throw new InventoryError(
              "Choose an active item on every receipt line.",
            );
          await tx.goodsReceipt.create({
            data: {
              id: requestId,
              supplierId: input.supplierId,
              reference: input.reference,
            },
          });
          await tx.inventoryMovement.createMany({
            data: input.lines.map((line) => ({
              ...line,
              branchId,
              commandId: requestId,
              reason: "Stock received",
              treatment: "",
            })),
          });
          if (input.bill)
            await saveBill(tx, requestId, branchId, requestId, input.bill);
          break;
        }
        case "bill":
          await saveBill(tx, input.receiptId, branchId, requestId, input.bill);
          break;
        case "cancel":
        case "payment": {
          const bill = await tx.supplierBill.findFirst({
            where: {
              id: input.billId,
              cancelled: false,
              receipt: { command: { branchId } },
            },
            include: { payments: true },
          });
          if (!bill)
            throw new InventoryError("Choose an open bill at this branch.");
          const paid = bill.payments.reduce((sum, p) => sum + p.amount, BigInt(0));
          if (input.action === "cancel") {
            if (paid > BigInt(0))
              throw new InventoryError(
                "A bill with recorded payments cannot be cancelled.",
              );
            await tx.supplierBill.update({
              where: { id: bill.id },
              data: { cancelled: true },
            });
          } else {
            if (
              input.amount <= 0 ||
              BigInt(input.amount) >
                bill.subtotal + bill.tax - bill.discount - paid
            )
              throw new InventoryError(
                "Enter a payment within the outstanding balance.",
              );
            await tx.supplierPayment.create({
              data: {
                id: requestId,
                billId: bill.id,
                amount: input.amount,
                method: input.method,
              },
            });
          }
          break;
        }
        default: {
          const { itemId, batch, expiry } = input;
          const key = { branchId, itemId, batch, expiry };
          const balance =
            (
              await tx.inventoryMovement.aggregate({
                where: key,
                _sum: { quantity: true },
              })
            )._sum.quantity ?? 0;
          const delta =
            input.action === "adjust"
              ? input.actual - input.expected
              : -input.quantity;
          if (
            input.action === "adjust" &&
            (balance !== input.expected || !delta)
          )
            throw new InventoryError(
              "Refresh the stock count and enter a different physical quantity.",
            );
          if (balance + delta < 0)
            throw new InventoryError(
              "Insufficient stock in this branch and batch.",
            );
          let patientId: string | null = null;
          if (input.action === "use" && input.patientNumber) {
            const registration = await tx.branchPatient.findFirst({
              where: {
                branchId,
                patient: { patientNumber: input.patientNumber, active: true },
              },
            });
            if (!registration)
              throw new InventoryError(
                "Patient number was not found at this branch.",
              );
            patientId = registration.patientId;
          }
          const movement = {
            ...key,
            commandId: requestId,
            reason:
              input.action === "transfer" ? "Branch transfer" : input.reason,
            patientId,
            treatment: input.action === "use" ? input.treatment : "",
          };
          await tx.inventoryMovement.create({
            data: { ...movement, quantity: delta },
          });
          if (input.action === "transfer") {
            if (
              input.toBranchId === branchId ||
              !(await tx.branch.count({
                where: { id: input.toBranchId, active: true },
              }))
            )
              throw new InventoryError("Choose another active branch.");
            await tx.inventoryMovement.create({
              data: {
                ...movement,
                branchId: input.toBranchId,
                quantity: -delta,
              },
            });
          }
        }
      }
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    )
      throw new InventoryError(
        "This name, supplier bill number or receipt link already exists.",
      );
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      ["P2003", "P2025"].includes(error.code)
    )
      throw new InventoryError(
        "The selected item, supplier or document is unavailable.",
      );
    throw error;
  }
  return requestId;
}
