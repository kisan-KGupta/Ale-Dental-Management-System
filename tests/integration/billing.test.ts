import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { hashPassword } from "better-auth/crypto";
import { auth } from "../../src/server/auth/auth";
import { prisma } from "../../src/server/db/prisma";
import { GET as getOptions } from "../../src/app/api/billing/options/route";
import { GET as getInvoices, POST as postInvoice } from "../../src/app/api/invoices/route";
import { GET as getInvoice } from "../../src/app/api/invoices/[id]/route";
import { POST as postPayment } from "../../src/app/api/payments/route";

const baseURL = process.env.BETTER_AUTH_URL;
if (!baseURL) throw new Error("BETTER_AUTH_URL is required.");
const password = "SyntheticBilling!123456789";
const routeParams = (id: string) => ({ params: Promise.resolve({ id }) });
function request(path: string, method: string, body?: object, cookie?: Headers) {
  return new Request(`${baseURL}${path}`, { method, headers: { ...Object.fromEntries(cookie ?? new Headers()), ...(body ? { "content-type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
}
async function signIn(email: string) {
  const response = await auth.handler(new Request(`${baseURL}/api/auth/sign-in/email`, { method: "POST", headers: { "content-type": "application/json", origin: baseURL! }, body: JSON.stringify({ email, password }) }));
  assert.equal(response.status, 200, await response.clone().text());
  return new Headers({ cookie: response.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ") });
}
type InvoiceBody = { paymentId?: string; invoice: { id: string; reference: string; branchId: string; patientId: string; visitId: string; totalPaisa: string; paidPaisa: string; outstandingPaisa: string; lines: { description: string; unitPricePaisa: string; totalPaisa: string }[]; receipts: { id: string; reference: string; amountPaisa: string; receivedBy: string; method: string; invoiceReference: string }[] } };

test("branch pricing, invoices and partial payments are persistent and isolated", async (t) => {
  const [b1, b2, patient, otherPatient, cashierRole, receptionistRole, doctor1, doctor2] = await Promise.all([
    prisma.branch.findUniqueOrThrow({ where: { code: "B1" } }), prisma.branch.findUniqueOrThrow({ where: { code: "B2" } }),
    prisma.patient.findUniqueOrThrow({ where: { patientNumber: "SYN-0001" } }), prisma.patient.findUniqueOrThrow({ where: { patientNumber: "SYN-0002" } }),
    prisma.role.findUniqueOrThrow({ where: { code: "RECEPTIONIST" } }), prisma.role.findUniqueOrThrow({ where: { code: "DENTIST" } }),
    prisma.staffProfile.findFirstOrThrow({ where: { branchId: (await prisma.branch.findUniqueOrThrow({ where: { code: "B1" } })).id } }),
    prisma.staffProfile.findFirstOrThrow({ where: { branchId: (await prisma.branch.findUniqueOrThrow({ where: { code: "B2" } })).id } }),
  ]);
  const users: string[] = [], visits: string[] = [], plans: string[] = [], items: string[] = [], invoices: string[] = [], paymentIds: string[] = [];
  const serviceId = randomUUID();
  try {
    for (const [branchId, roleId] of [[b1.id, cashierRole.id], [b2.id, cashierRole.id], [b1.id, receptionistRole.id]]) {
      const id = randomUUID(); users.push(id);
      await prisma.user.create({ data: { id, name: "Synthetic billing staff", email: `${id}@example.invalid`, branchId, roleId, accounts: { create: { id: randomUUID(), providerId: "credential", accountId: id, password: await hashPassword(password) } } } });
    }
    const cashier = await signIn(`${users[0]}@example.invalid`), otherCashier = await signIn(`${users[1]}@example.invalid`), reception = await signIn(`${users[2]}@example.invalid`);
    await prisma.service.create({ data: { id: serviceId, code: `SYN-BILL-${randomUUID().slice(0, 8)}`, name: "Synthetic branch procedure" } });
    await prisma.branchPrice.createMany({ data: [{ branchId: b1.id, serviceId, amountPaisa: BigInt(1_000_000) }, { branchId: b2.id, serviceId, amountPaisa: BigInt(1_200_000) }] });
    for (const [branchId, doctorId] of [[b1.id, doctor1.id], [b2.id, doctor2.id]]) {
      const visit = await prisma.visit.create({ data: { branchId, patientId: patient.id, doctorId, visitDate: new Date("2036-12-14T00:00:00Z") } }); visits.push(visit.id);
      const plan = await prisma.treatmentPlan.create({ data: { visitId: visit.id, branchId, patientId: patient.id, doctorId, authorId: users[branchId === b1.id ? 0 : 1], status: "COMPLETED" } }); plans.push(plan.id);
      items.push((await prisma.treatmentItem.create({ data: { planId: plan.id, serviceId, authorId: users[branchId === b1.id ? 0 : 1], procedure: "Synthetic branch procedure", estimatedCostPaisa: BigInt(1_000_000), status: "COMPLETED", dateProposed: new Date("2036-12-14T00:00:00Z"), dateCompleted: new Date("2036-12-14T00:00:00Z") } })).id);
    }

    await t.test("price visibility, auth and ownership validation", async () => {
      assert.equal((await getOptions(request(`/api/billing/options?branchId=${b1.id}`, "GET"))).status, 401);
      assert.equal((await getOptions(request(`/api/billing/options?branchId=${b1.id}`, "GET", undefined, reception))).status, 403);
      assert.equal((await getOptions(request(`/api/billing/options?branchId=${b2.id}`, "GET", undefined, cashier))).status, 403);
      const one = await (await getOptions(request(`/api/billing/options?branchId=${b1.id}`, "GET", undefined, cashier))).json() as { prices: { serviceId: string; amountPaisa: string }[] };
      const two = await (await getOptions(request(`/api/billing/options?branchId=${b2.id}`, "GET", undefined, otherCashier))).json() as { prices: { serviceId: string; amountPaisa: string }[] };
      assert.equal(one.prices.find((price) => price.serviceId === serviceId)?.amountPaisa, "1000000");
      assert.equal(two.prices.find((price) => price.serviceId === serviceId)?.amountPaisa, "1200000");
      const body = { visitId: visits[0], idempotencyKey: randomUUID(), lines: [{ serviceId, quantity: 1, treatmentItemId: items[0] }] };
      assert.equal((await postInvoice(request("/api/invoices", "POST", body))).status, 401);
      assert.equal((await postInvoice(request("/api/invoices", "POST", body, reception))).status, 403);
      assert.equal((await postInvoice(request("/api/invoices", "POST", body, otherCashier))).status, 403);
      assert.equal((await postInvoice(request("/api/invoices", "POST", { ...body, visitId: randomUUID() }, cashier))).status, 404);
      assert.equal((await postInvoice(request("/api/invoices", "POST", { ...body, patientId: otherPatient.id }, cashier))).status, 400);
      assert.equal((await postInvoice(request("/api/invoices", "POST", { ...body, totalPaisa: "1" }, cashier))).status, 400);
      assert.equal((await postInvoice(request("/api/invoices", "POST", { ...body, lines: [{ ...body.lines[0], unitPricePaisa: "1" }] }, cashier))).status, 400);
      assert.equal((await postInvoice(request("/api/invoices", "POST", { ...body, createdById: users[1] }, cashier))).status, 400);
      assert.equal((await postInvoice(request("/api/invoices", "POST", { ...body, lines: [{ serviceId, quantity: 1, treatmentItemId: items[1] }] }, cashier))).status, 409);
    });

    await t.test("invoice snapshots current branch price and retries safely", async () => {
      const body = { visitId: visits[0], idempotencyKey: randomUUID(), lines: [{ serviceId, quantity: 1, treatmentItemId: items[0] }] };
      const response = await postInvoice(request("/api/invoices", "POST", body, cashier));
      assert.equal(response.status, 201, await response.clone().text());
      const saved = (await response.json() as InvoiceBody).invoice; invoices.push(saved.id);
      assert.equal(saved.branchId, b1.id); assert.equal(saved.patientId, patient.id); assert.equal(saved.visitId, visits[0]);
      assert.equal(saved.totalPaisa, "1000000"); assert.equal(saved.lines[0].unitPricePaisa, "1000000");
      assert.equal(await prisma.auditEvent.count({ where: { action: "invoice.created", subjectId: saved.id, actorId: users[0] } }), 1);
      assert.equal((await getInvoice(request(`/api/invoices/${saved.id}`, "GET", undefined, otherCashier), routeParams(saved.id))).status, 403);
      assert.equal((await getInvoices(request(`/api/invoices?branchId=${b2.id}`, "GET", undefined, cashier))).status, 403);
      assert.equal((await postInvoice(request("/api/invoices", "POST", body, cashier))).status, 201);
      assert.equal(await prisma.invoice.count({ where: { idempotencyKey: body.idempotencyKey } }), 1);
      assert.equal((await postInvoice(request("/api/invoices", "POST", { ...body, lines: [{ serviceId, quantity: 2 }] }, cashier))).status, 409);
      assert.equal((await postInvoice(request("/api/invoices", "POST", { ...body, idempotencyKey: randomUUID() }, cashier))).status, 409);
      await prisma.branchPrice.update({ where: { branchId_serviceId: { branchId: b1.id, serviceId } }, data: { amountPaisa: BigInt(1_500_000) } });
      await prisma.service.update({ where: { id: serviceId }, data: { name: "Renamed synthetic service" } });
      const reread = (await (await getInvoice(request(`/api/invoices/${saved.id}`, "GET", undefined, cashier), routeParams(saved.id))).json() as InvoiceBody).invoice;
      assert.equal(reread.totalPaisa, "1000000"); assert.equal(reread.lines[0].description, "Synthetic branch procedure");
      const newer = await postInvoice(request("/api/invoices", "POST", { visitId: visits[0], idempotencyKey: randomUUID(), lines: [{ serviceId, quantity: 1 }] }, cashier));
      assert.equal(newer.status, 201, await newer.clone().text());
      const current = (await newer.json() as InvoiceBody).invoice; invoices.push(current.id);
      assert.equal(current.totalPaisa, "1500000"); assert.equal(current.lines[0].description, "Renamed synthetic service");
      const other = await postInvoice(request("/api/invoices", "POST", { visitId: visits[1], idempotencyKey: randomUUID(), lines: [{ serviceId, quantity: 1, treatmentItemId: items[1] }] }, otherCashier));
      assert.equal(other.status, 201, await other.clone().text());
      invoices.push((await other.json() as InvoiceBody).invoice.id);
    });

    await t.test("partial payment, receipt, idempotency and overpayment", async () => {
      const body = { invoiceId: invoices[0], idempotencyKey: randomUUID(), amountNpr: "4000.00", method: "Cash" };
      assert.equal((await postPayment(request("/api/payments", "POST", body))).status, 401);
      assert.equal((await postPayment(request("/api/payments", "POST", body, reception))).status, 403);
      assert.equal((await postPayment(request("/api/payments", "POST", { ...body, invoiceId: invoices[2] }, cashier))).status, 403);
      assert.equal((await postPayment(request("/api/payments", "POST", { ...body, receivedById: users[1] }, cashier))).status, 400);
      assert.equal((await postPayment(request("/api/payments", "POST", { ...body, totalPaisa: "1" }, cashier))).status, 400);
      assert.equal((await postPayment(request("/api/payments", "POST", { ...body, amountNpr: "0" }, cashier))).status, 400);
      assert.equal((await postPayment(request("/api/payments", "POST", { ...body, amountNpr: "10000.01" }, cashier))).status, 409);
      const response = await postPayment(request("/api/payments", "POST", body, cashier));
      assert.equal(response.status, 201, await response.clone().text());
      const paymentBody = await response.json() as InvoiceBody;
      const saved = paymentBody.invoice;
      assert.equal(saved.paidPaisa, "400000"); assert.equal(saved.outstandingPaisa, "600000");
      assert.equal(saved.receipts.length, 1); assert.equal(saved.receipts[0].amountPaisa, "400000"); assert.equal(saved.receipts[0].receivedBy, "Synthetic billing staff"); assert.equal(saved.receipts[0].method, "Cash"); assert.equal(saved.receipts[0].invoiceReference, saved.reference);
      assert.equal(paymentBody.paymentId, saved.receipts[0].id);
      paymentIds.push(saved.receipts[0].id);
      assert.equal((await postPayment(request("/api/payments", "POST", body, cashier))).status, 201);
      assert.equal(await prisma.payment.count({ where: { idempotencyKey: body.idempotencyKey } }), 1);
      assert.equal((await postPayment(request("/api/payments", "POST", { ...body, amountNpr: "5000.00" }, cashier))).status, 409);
      const final = await postPayment(request("/api/payments", "POST", { invoiceId: invoices[0], idempotencyKey: randomUUID(), amountNpr: "6000", method: "Card" }, cashier));
      assert.equal(final.status, 201, await final.clone().text());
      const settled = (await final.json() as InvoiceBody).invoice; paymentIds.push(settled.receipts[1].id);
      assert.equal(settled.paidPaisa, "1000000"); assert.equal(settled.outstandingPaisa, "0"); assert.equal(settled.receipts.length, 2);
      assert.equal((await postPayment(request("/api/payments", "POST", { invoiceId: invoices[0], idempotencyKey: randomUUID(), amountNpr: "1", method: "Cash" }, cashier))).status, 409);
      assert.equal(await prisma.auditEvent.count({ where: { action: "payment.recorded", subjectId: saved.receipts[0].id } }), 1);
    });

    await t.test("concurrent payments serialize and invalid allocation rolls back", async () => {
      const inputs = [randomUUID(), randomUUID()].map((key) => ({ invoiceId: invoices[1], idempotencyKey: key, amountNpr: "10000", method: "Cash" }));
      const [first, second] = await Promise.all(inputs.map((input) => postPayment(request("/api/payments", "POST", input, cashier))));
      assert.deepEqual([first.status, second.status].sort(), [201, 409]);
      const stored = (await (await getInvoice(request(`/api/invoices/${invoices[1]}`, "GET", undefined, cashier), routeParams(invoices[1]))).json() as InvoiceBody).invoice;
      assert.equal(stored.paidPaisa, "1000000"); assert.equal(stored.outstandingPaisa, "500000"); paymentIds.push(stored.receipts[0].id);
      const rollbackKey = randomUUID();
      await assert.rejects(prisma.$transaction(async (tx) => {
        const payment = await tx.payment.create({ data: { reference: `SYN-${randomUUID()}`, idempotencyKey: rollbackKey, branchId: b1.id, patientId: patient.id, receivedById: users[0], paidDate: new Date("2036-12-14T00:00:00Z"), method: "Cash", amountPaisa: BigInt(100) } });
        await tx.paymentAllocation.create({ data: { paymentId: payment.id, invoiceId: invoices[2], branchId: b1.id, patientId: patient.id, amountPaisa: BigInt(100) } });
      }), (error: unknown) => typeof error === "object" && error !== null && "code" in error && error.code === "P2003");
      assert.equal(await prisma.payment.count({ where: { idempotencyKey: rollbackKey } }), 0);
      assert.equal(await prisma.paymentAllocation.count({ where: { paymentId: { in: paymentIds } } }), paymentIds.length);
    });
  } finally {
    // Also clean writes if an authorization expectation fails after a successful response.
    invoices.push(...(await prisma.invoice.findMany({ where: { createdById: { in: users } }, select: { id: true } })).map(row => row.id));
    paymentIds.push(...(await prisma.payment.findMany({ where: { receivedById: { in: users } }, select: { id: true } })).map(row => row.id));
    const allocations = await prisma.paymentAllocation.findMany({ where: { paymentId: { in: paymentIds } }, select: { id: true } });
    await prisma.auditEvent.deleteMany({ where: { OR: [{ actorId: { in: users } }, { subjectId: { in: [...invoices, ...paymentIds, ...allocations.map((item) => item.id)] } }] } });
    await prisma.paymentAllocation.deleteMany({ where: { paymentId: { in: paymentIds } } });
    await prisma.payment.deleteMany({ where: { id: { in: paymentIds } } });
    await prisma.invoiceLine.deleteMany({ where: { invoiceId: { in: invoices } } });
    await prisma.invoice.deleteMany({ where: { id: { in: invoices } } });
    await prisma.treatmentItem.deleteMany({ where: { id: { in: items } } });
    await prisma.treatmentPlan.deleteMany({ where: { id: { in: plans } } });
    await prisma.visit.deleteMany({ where: { id: { in: visits } } });
    await prisma.branchPrice.deleteMany({ where: { serviceId } });
    await prisma.service.deleteMany({ where: { id: serviceId } });
    await prisma.session.deleteMany({ where: { userId: { in: users } } });
    await prisma.account.deleteMany({ where: { userId: { in: users } } });
    await prisma.user.deleteMany({ where: { id: { in: users } } });
  }
});
