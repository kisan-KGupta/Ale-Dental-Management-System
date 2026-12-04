import "dotenv/config";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../../src/server/db/prisma";
import { postInventory } from "../../src/server/operations/inventory";
import { inventoryReport } from "../../src/server/operations/inventory-report";
import { expiringStock } from "../../src/lib/inventory-expiry";
import { nepalToday } from "../../src/lib/dates";

test("goods, bills and payments have independent branch-scoped postings", async (t) => {
  const [branch, other] = await prisma.branch.findMany({
    where: { active: true },
    orderBy: { code: "asc" },
    take: 2,
  });
  const role = await prisma.role.findUniqueOrThrow({
    where: { code: "SUPER_ADMIN" },
  });
  const actor = await prisma.user.upsert({
    where: { email: "synthetic.inventory.manager@example.invalid" },
    update: {},
    create: {
      id: randomUUID(),
      email: "synthetic.inventory.manager@example.invalid",
      name: "Synthetic inventory manager",
      roleId: role.id,
      isTraining: true,
    },
  });
  const access = {
    userId: actor.id,
    roleCode: "SUPER_ADMIN",
    branchId: null,
    isCentral: true,
    permissions: new Set(["settings.manage"]),
  };
  const date = nepalToday(),
    tag = randomUUID().slice(0, 8);
  const send = (payload: object) =>
    postInventory(access, {
      requestId: randomUUID(),
      branchId: branch.id,
      date,
      ...payload,
    });
  const supplierId = await send({
    action: "supplier",
    name: "Synthetic supplies " + tag,
  });
  const itemId = await send({
    action: "item",
    name: "Synthetic gloves " + tag,
    unit: "Box",
    category: "Consumables",
    minimum: 5,
    active: true,
  });
  const lot = { itemId, batch: "N1", expiry: date };
  const receive = {
    action: "receive",
    supplierId,
    lines: [{ ...lot, quantity: 10 }],
    requestId: randomUUID(),
  };
  const onHand = async (branchId = branch.id) =>
    (
      await prisma.inventoryMovement.aggregate({
        where: { itemId, branchId },
        _sum: { quantity: true },
      })
    )._sum.quantity ?? 0;
  let receiptId = "",
    billId = "";
  const bill = {
    number: tag,
    date,
    subtotal: "5000",
    tax: "0",
    discount: "0",
    paid: "0",
  };
  await t.test(
    "receipt immediately posts stock, remains pending, and retries once",
    async () => {
      receiptId = await send(receive);
      await send(receive);
      assert.equal(await onHand(), 10);
      assert.equal(
        await prisma.supplierBill.count({ where: { receiptId } }),
        0,
      );
      assert.equal(
        await prisma.inventoryMovement.count({
          where: { commandId: receiptId },
        }),
        1,
      );
    },
  );
  await t.test("entering the later bill creates a payable only", async () => {
    billId = await send({ action: "bill", receiptId, bill });
    assert.equal(
      (await inventoryReport(access)).bills.find((b) => b.id === billId)
        ?.status,
      "ENTERED",
    );
    await assert.rejects(send({ action: "bill", receiptId, bill }));
    assert.equal(await onHand(), 10);
  });
  await t.test(
    "partial and final payments preserve stock and prevent overpayment",
    async () => {
      const pay = { action: "payment", billId, method: "Cash", amount: "1000" };
      await send(pay);
      assert.equal(
        (await inventoryReport(access)).bills.find((b) => b.id === billId)
          ?.status,
        "PARTIALLY_PAID",
      );
      await assert.rejects(send({ ...pay, amount: "4001" }));
      await send({ ...pay, amount: "4000" });
      assert.equal(
        (await inventoryReport(access)).bills.find((b) => b.id === billId)
          ?.status,
        "PAID",
      );
      assert.equal(await onHand(), 10);
    },
  );
  await t.test(
    "usage and physical adjustments append signed, audited movements",
    async () => {
      const movement = await send({
        action: "use",
        ...lot,
        quantity: 2,
        reason: "Internal use",
      });
      assert.equal(await onHand(), 8);
      assert.equal(
        (
          await prisma.inventoryMovement.findFirstOrThrow({
            where: { commandId: movement },
          })
        ).quantity,
        -2,
      );
      const adjustment = await send({
        action: "adjust",
        ...lot,
        expected: 8,
        actual: 6,
        reason: "Counting correction",
      });
      assert.equal(await onHand(), 6);
      assert.equal(
        await prisma.auditEvent.count({
          where: { subjectId: adjustment, actorId: actor.id },
        }),
        1,
      );
      await assert.rejects(
        send({
          action: "adjust",
          ...lot,
          expected: 8,
          actual: 7,
          reason: "Missing",
        }),
      );
    },
  );
  await t.test(
    "another branch cannot consume the balance or attach a bill or payment",
    async () => {
      assert.equal(await onHand(other.id), 0);
      await assert.rejects(
        send({
          branchId: other.id,
          action: "use",
          ...lot,
          quantity: 1,
          reason: "Other",
        }),
      );
      await assert.rejects(
        send({ branchId: other.id, action: "bill", receiptId, bill }),
      );
      await assert.rejects(
        send({
          branchId: other.id,
          action: "payment",
          billId,
          amount: "1",
          method: "Cash",
        }),
      );
      await assert.rejects(inventoryReport({ ...access, isCentral: false }));
      await assert.rejects(
        postInventory({ ...access, roleCode: "ADMIN_ASSISTANT" }, receive),
      );
    },
  );
  await t.test(
    "expiry reports use outstanding lot quantities and exclude distant or undated stock",
    async () => {
      await send({
        action: "receive",
        supplierId,
        lines: [
          { itemId, batch: "future", expiry: "2099-01-01", quantity: 2 },
          { itemId, batch: "", expiry: "", quantity: 3 },
        ],
      });
      const rows = expiringStock(
        (await inventoryReport(access)).balances.filter(
          (b) => b.itemId === itemId,
        ),
        date,
      );
      assert.deepEqual(
        rows.map((r) => [r.batch, r.quantity]),
        [["N1", 6]],
      );
    },
  );
  await t.test(
    "failed bill during receipt rolls back the whole receipt; cancellation releases a pending receipt",
    async () => {
      const before = await onHand();
      await assert.rejects(send({ ...receive, requestId: randomUUID(), bill }));
      assert.equal(await onHand(), before);
      const next = await send({
        ...receive,
        requestId: randomUUID(),
        bill: { ...bill, number: tag + "-2" },
      });
      await send({
        action: "cancel",
        billId: next,
        notes: "Incorrect supplier document",
      });
      await send({
        action: "bill",
        receiptId: next,
        bill: { ...bill, number: tag + "-3" },
      });
      assert.equal(await onHand(), before + 10);
    },
  );
  await t.test("competing transfers cannot overdraw a lot", async () => {
    const transfer = {
      action: "transfer",
      ...lot,
      toBranchId: other.id,
      quantity: 12,
    };
    const results = await Promise.allSettled([send(transfer), send(transfer)]);
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal(await onHand(other.id), 12);
  });
});
