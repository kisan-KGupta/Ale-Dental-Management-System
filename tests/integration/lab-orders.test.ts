import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prisma } from "../../src/server/db/prisma";
import { createLabOrder, changeLabStatus, readLabOrder, recordLabResult, listLabOrders, resolveLabReportQr } from "../../src/server/lab/orders";
import { GET as scanReport } from "../../src/app/lab/reports/scan/[token]/route";
import type { AccessContext } from "../../src/server/access/access";

test("lab order lifecycle preserves results and branch scope without central verification", async () => {
  const branch = await prisma.branch.findUniqueOrThrow({ where: { code: "ALE-BTL-01" } });
  const other = await prisma.branch.findUniqueOrThrow({ where: { code: "ALE-BTL-02" } });
  const testItem = await prisma.labTest.findFirstOrThrow({ where: { branchId: branch.id, name: "CBC" } });
  const patientId = randomUUID();
  const ids = { receptionist: randomUUID(), dentist: randomUUID(), technician: randomUUID(), verifier: randomUUID(), admin: randomUUID() };
  const roleCodes = { receptionist: "RECEPTIONIST", dentist: "DENTIST", technician: "LAB_TECH", verifier: "LAB_VERIFIER", admin: "SUPER_ADMIN" } as const;
  const permissions = {
    receptionist: ["lab.read", "lab.order", "lab.collect"], dentist: ["lab.read", "lab.order"],
    technician: ["lab.read", "lab.result", "lab.collect"], verifier: ["lab.read", "lab.result", "lab.verify"],
    admin: ["lab.read", "lab.order", "lab.collect"],
  } as const;
  const access = (key: keyof typeof ids, branchId = branch.id): AccessContext => ({ userId: ids[key], roleCode: roleCodes[key], branchId: key === "admin" ? null : branchId, isCentral: key === "admin", permissions: new Set(permissions[key]) });
  let orderId = "";
  try {
    for (const [key, id] of Object.entries(ids)) {
      const role = await prisma.role.findUniqueOrThrow({ where: { code: roleCodes[key as keyof typeof roleCodes] } });
      await prisma.user.create({ data: { id, name: `Synthetic lab ${key}`, email: `${id}@example.invalid`, roleId: role.id, branchId: key === "admin" ? null : branch.id, isTraining: true } });
    }
    const doctor = await prisma.staffProfile.create({ data: { userId: ids.dentist, branchId: branch.id, designation: "Dentist" } });
    await prisma.patient.create({ data: { id: patientId, patientNumber: `SYN-LAB-${patientId.slice(0, 12)}`, name: "Synthetic lab lifecycle patient" } });
    await prisma.branchPatient.create({ data: { branchId: branch.id, patientId } });
    const input = { idempotencyKey: randomUUID(), branchId: branch.id, patientId, referringDoctorId: doctor.id, testIds: [testItem.id], panelIds: [], sampleType: "Blood", notes: "Synthetic order" };
    const order = await createLabOrder(access("receptionist"), input);
    orderId = order.id;
    assert.match(order.reference, /^LAB-/);
    assert.equal(order.status, "REQUESTED");
    assert.equal(order.items.length, 1);
    assert.equal(order.items[0].testName, "CBC");
    assert.equal((await createLabOrder(access("receptionist"), input)).id, order.id);
    await assert.rejects(() => createLabOrder(access("receptionist"), { ...input, notes: "Changed", idempotencyKey: input.idempotencyKey }));
    await assert.rejects(() => readLabOrder(access("receptionist", other.id), order.id));
    assert.equal((await listLabOrders(access("dentist"), branch.id, patientId)).length, 1);
    assert.equal((await listLabOrders(access("receptionist", other.id), other.id)).length, 0);
    await assert.rejects(() => changeLabStatus(access("admin"), order.id, { status: "VERIFIED" }));
    await assert.rejects(() => changeLabStatus(access("receptionist"), order.id, { status: "IN_PROGRESS" }));
    await changeLabStatus(access("receptionist"), order.id, { status: "SAMPLE_COLLECTED" });
    await changeLabStatus(access("technician"), order.id, { status: "IN_PROGRESS" });
    await assert.rejects(() => changeLabStatus(access("technician"), order.id, { status: "RESULTS_ENTERED" }));
    const first = await recordLabResult(access("technician"), order.id, { itemId: order.items[0].id, value: "Synthetic textual result", flag: null });
    assert.equal(first.items[0].latestResult?.revision, 1);
    const corrected = await recordLabResult(access("technician"), order.id, { itemId: order.items[0].id, value: "Synthetic corrected value", flag: "NORMAL" });
    assert.equal(corrected.items[0].resultHistory.length, 2);
    await changeLabStatus(access("technician"), order.id, { status: "RESULTS_ENTERED" });
    await assert.rejects(() => changeLabStatus(access("admin"), order.id, { status: "VERIFIED" }));
    await changeLabStatus(access("verifier"), order.id, { status: "VERIFIED" });
    const released = await changeLabStatus(access("verifier"), order.id, { status: "RELEASED" });
    assert.equal(released.status, "RELEASED");
    assert.equal(released.events.length, 6);
    await assert.rejects(() => recordLabResult(access("technician"), order.id, { itemId: order.items[0].id, value: "Unauthorized rewrite" }));
    assert.equal((await readLabOrder(access("dentist"), order.id)).items[0].latestResult?.value, "Synthetic corrected value");
    const token = (await prisma.labOrder.findUniqueOrThrow({ where: { id: order.id }, select: { qrToken: true } })).qrToken;
    assert.match(token, /^[a-f0-9]{64}$/);
    assert.equal((await scanReport(new Request(`http://localhost/lab/reports/scan/${token}`), { params: Promise.resolve({ token }) })).status, 303);
    await assert.rejects(() => resolveLabReportQr(access("receptionist", other.id), token));
    assert.equal(await resolveLabReportQr(access("dentist"), token), order.id);
    assert.equal(await prisma.auditEvent.count({ where: { subjectId: order.id, action: "lab.report_qr_opened" } }), 1);
  } finally {
    if (orderId) {
      const itemIds = (await prisma.labOrderItem.findMany({ where: { orderId }, select: { id: true } })).map(item => item.id);
      await prisma.labResultEntry.deleteMany({ where: { itemId: { in: itemIds } } });
      await prisma.labOrderEvent.deleteMany({ where: { orderId } });
      await prisma.labOrderItem.deleteMany({ where: { orderId } });
      await prisma.auditEvent.deleteMany({ where: { subjectId: orderId } });
      await prisma.labOrder.deleteMany({ where: { id: orderId } });
    }
    await prisma.branchPatient.deleteMany({ where: { patientId } });
    await prisma.patient.deleteMany({ where: { id: patientId } });
    await prisma.staffProfile.deleteMany({ where: { userId: ids.dentist } });
    await prisma.auditEvent.deleteMany({ where: { actorId: { in: Object.values(ids) } } });
    await prisma.user.deleteMany({ where: { id: { in: Object.values(ids) } } });
    await prisma.$disconnect();
  }
});
