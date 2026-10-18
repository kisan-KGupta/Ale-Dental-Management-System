import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { auth } from "../../src/server/auth/auth";
import { prisma } from "../../src/server/db/prisma";
import { POST as postInvoice } from "../../src/app/api/invoices/route";
import { POST as postPayment } from "../../src/app/api/payments/route";
import { GET as getStatement } from "../../src/app/api/billing/statement/route";
import { createLabOrder } from "../../src/server/lab/orders";
import type { AccessContext } from "../../src/server/access/access";

const base = process.env.BETTER_AUTH_URL;
if (!base) throw new Error("BETTER_AUTH_URL is required.");
const password = "SyntheticLabBilling!123456789";
const request = (path: string, method: string, body?: object, cookie?: Headers) => new Request(`${base}${path}`, { method,
  headers: { ...Object.fromEntries(cookie ?? new Headers()), ...(body ? { "content-type": "application/json" } : {}) },
  ...(body ? { body: JSON.stringify(body) } : {}) });
async function signIn(email: string) {
  const response = await auth.handler(request("/api/auth/sign-in/email", "POST", { email, password }));
  assert.equal(response.status, 200, await response.clone().text());
  return new Headers({ cookie: response.headers.getSetCookie().map(value => value.split(";")[0]).join("; ") });
}

test("lab and combined billing snapshot branch prices, protect scope and count payments once", async () => {
  const branch = await prisma.branch.findUniqueOrThrow({ where: { code: "ALE-BTL-01" } });
  const other = await prisma.branch.findUniqueOrThrow({ where: { code: "ALE-BTL-02" } });
  const receptionist = await prisma.role.findUniqueOrThrow({ where: { code: "RECEPTIONIST" } });
  const dentist = await prisma.role.findUniqueOrThrow({ where: { code: "DENTIST" } });
  const patientId = randomUUID(), doctorId = randomUUID(), staffId = randomUUID(), otherId = randomUUID();
  const labTestId = randomUUID(), serviceId = randomUUID();
  const orderIds: string[] = [], invoiceIds: string[] = [];
  let visitId = "";
  try {
    await prisma.user.create({ data: { id: doctorId, name: "Synthetic dentist", email: `${doctorId}@example.invalid`, roleId: dentist.id, branchId: branch.id, isTraining: true } });
    for (const [id, branchId] of [[staffId, branch.id], [otherId, other.id]]) await prisma.user.create({ data: { id, name: "Synthetic receptionist", email: `${id}@example.invalid`, roleId: receptionist.id, branchId, isTraining: true,
      accounts: { create: { id: randomUUID(), providerId: "credential", accountId: id, password: await hashPassword(password) } } } });
    const doctor = await prisma.staffProfile.create({ data: { userId: doctorId, branchId: branch.id, designation: "Dentist" } });
    await prisma.patient.create({ data: { id: patientId, patientNumber: `SYN-LBI-${patientId.slice(0, 12)}`, name: "Synthetic billing patient" } });
    await prisma.branchPatient.create({ data: { branchId: branch.id, patientId } });
    await prisma.labTest.create({ data: { id: labTestId, branchId: branch.id, name: `Synthetic test ${labTestId}`, department: "Other", pricePaisa: BigInt(25000) } });
    await prisma.service.create({ data: { id: serviceId, code: `SYN-LBI-${serviceId.slice(0, 8)}`, name: "Synthetic dental service" } });
    await prisma.branchPrice.create({ data: { branchId: branch.id, serviceId, amountPaisa: BigInt(75000) } });
    const access: AccessContext = { userId: staffId, roleCode: "RECEPTIONIST", branchId: branch.id, isCentral: false, permissions: new Set(["lab.order", "lab.read", "billing.write", "billing.read"]) };
    const makeOrder = async () => {
      const order = await createLabOrder(access, { idempotencyKey: randomUUID(), branchId: branch.id, patientId, referringDoctorId: doctor.id, testIds: [labTestId], panelIds: [] });
      orderIds.push(order.id); return order;
    };
    const first = await makeOrder(), second = await makeOrder();
    visitId = (await prisma.visit.create({ data: { branchId: branch.id, patientId, doctorId: doctor.id, visitDate: new Date("2036-12-14T00:00:00Z") } })).id;
    const cookie = await signIn(`${staffId}@example.invalid`), otherCookie = await signIn(`${otherId}@example.invalid`);
    const labBody = { category: "LAB", branchId: branch.id, patientId, labOrderItemIds: [first.items[0].id], idempotencyKey: randomUUID() };
    assert.equal((await postInvoice(request("/api/invoices", "POST", labBody))).status, 401);
    assert.equal((await postInvoice(request("/api/invoices", "POST", labBody, otherCookie))).status, 403);
    const labResponse = await postInvoice(request("/api/invoices", "POST", labBody, cookie));
    assert.equal(labResponse.status, 201, await labResponse.clone().text());
    const lab = (await labResponse.json() as { invoice: { id: string; category: string; totalPaisa: string; lines: { labOrderItemId: string; unitPricePaisa: string }[] } }).invoice;
    invoiceIds.push(lab.id);
    assert.equal(lab.category, "LAB"); assert.equal(lab.totalPaisa, "25000"); assert.equal(lab.lines[0].labOrderItemId, first.items[0].id);
    assert.equal((await postInvoice(request("/api/invoices", "POST", labBody, cookie))).status, 201);
    assert.equal((await postInvoice(request("/api/invoices", "POST", { ...labBody, idempotencyKey: randomUUID() }, cookie))).status, 409);
    await prisma.labTest.update({ where: { id: labTestId }, data: { pricePaisa: BigInt(30000) } });
    const combinedBody = { category: "COMBINED", visitId, labOrderItemIds: [second.items[0].id], lines: [{ serviceId, quantity: 1 }], idempotencyKey: randomUUID() };
    const combinedResponse = await postInvoice(request("/api/invoices", "POST", combinedBody, cookie));
    assert.equal(combinedResponse.status, 201, await combinedResponse.clone().text());
    const combined = (await combinedResponse.json() as { invoice: { id: string; totalPaisa: string; lines: { labOrderItemId: string | null; unitPricePaisa: string }[] } }).invoice;
    invoiceIds.push(combined.id);
    assert.equal(combined.totalPaisa, "105000"); assert.equal(combined.lines.find(line => line.labOrderItemId)?.unitPricePaisa, "30000");
    const paymentResponse = await postPayment(request("/api/payments", "POST", { invoiceId: combined.id, amountNpr: "200", method: "Cash", idempotencyKey: randomUUID() }, cookie));
    assert.equal(paymentResponse.status, 201, await paymentResponse.clone().text());
    const statementResponse = await getStatement(request(`/api/billing/statement?branchId=${branch.id}&patientId=${patientId}`, "GET", undefined, cookie));
    assert.equal(statementResponse.status, 200, await statementResponse.clone().text());
    const statement = (await statementResponse.json() as { statement: { totalPaisa: string; paidPaisa: string; outstandingPaisa: string; invoices: unknown[] } }).statement;
    assert.equal(statement.totalPaisa, "130000"); assert.equal(statement.paidPaisa, "20000"); assert.equal(statement.outstandingPaisa, "110000"); assert.equal(statement.invoices.length, 2);
    assert.equal((await getStatement(request(`/api/billing/statement?branchId=${branch.id}&patientId=${patientId}`, "GET", undefined, otherCookie))).status, 403);
  } finally {
    const payments = await prisma.payment.findMany({ where: { receivedById: staffId }, select: { id: true } });
    const paymentIds = payments.map(row => row.id);
    await prisma.auditEvent.deleteMany({ where: { actorId: { in: [staffId, otherId, doctorId] } } });
    await prisma.paymentAllocation.deleteMany({ where: { paymentId: { in: paymentIds } } });
    await prisma.payment.deleteMany({ where: { id: { in: paymentIds } } });
    await prisma.invoiceLine.deleteMany({ where: { invoiceId: { in: invoiceIds } } });
    await prisma.invoice.deleteMany({ where: { id: { in: invoiceIds } } });
    await prisma.labOrderEvent.deleteMany({ where: { orderId: { in: orderIds } } });
    await prisma.labOrderItem.deleteMany({ where: { orderId: { in: orderIds } } });
    await prisma.labOrder.deleteMany({ where: { id: { in: orderIds } } });
    if (visitId) await prisma.visit.deleteMany({ where: { id: visitId } });
    await prisma.branchPrice.deleteMany({ where: { branchId: branch.id, serviceId } });
    await prisma.service.deleteMany({ where: { id: serviceId } });
    await prisma.labTest.deleteMany({ where: { id: labTestId } });
    await prisma.branchPatient.deleteMany({ where: { branchId: branch.id, patientId } });
    await prisma.patient.deleteMany({ where: { id: patientId } });
    await prisma.staffProfile.deleteMany({ where: { userId: doctorId } });
    await prisma.session.deleteMany({ where: { userId: { in: [staffId, otherId] } } });
    await prisma.account.deleteMany({ where: { userId: { in: [staffId, otherId] } } });
    await prisma.user.deleteMany({ where: { id: { in: [staffId, otherId, doctorId] } } });
    await prisma.$disconnect();
  }
});
