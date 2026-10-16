import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { hashPassword } from "better-auth/crypto";
import { auth } from "../../src/server/auth/auth";
import { prisma } from "../../src/server/db/prisma";
import { nepalToday } from "../../src/lib/dates";
import { POST as submit } from "../../src/app/api/public/appointment-requests/route";
import { GET as list } from "../../src/app/api/appointment-requests/route";
import { PATCH as decline } from "../../src/app/api/appointment-requests/[id]/route";
import { POST as book } from "../../src/app/api/appointments/route";
import { createAppointment } from "../../src/server/scheduling/appointments";

const base = process.env.BETTER_AUTH_URL!;
const phone = `98${String(Math.floor(Math.random() * 100000000)).padStart(8, "0")}`;
const ratePhone = `97${String(Math.floor(Math.random() * 100000000)).padStart(8, "0")}`;
const users: string[] = [];
function req(path: string, method = "GET", body?: object, headers = new Headers()) {
  return new Request(`${base}${path}`, { method, headers: { ...Object.fromEntries(headers), ...(body ? { "content-type": "application/json", origin: base } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
}
async function staff(roleCode: string, branchId: string | null) {
  const id = randomUUID(); users.push(id);
  const role = await prisma.role.findUniqueOrThrow({ where: { code: roleCode } });
  const password = "SyntheticRequestTest!123456789";
  await prisma.user.create({ data: { id, name: "Synthetic request reviewer", email: `${id}@example.invalid`, branchId, roleId: role.id,
    accounts: { create: { id: randomUUID(), providerId: "credential", accountId: id, password: await hashPassword(password) } } } });
  const response = await auth.handler(req("/api/auth/sign-in/email", "POST", { email: `${id}@example.invalid`, password }));
  assert.equal(response.status, 200);
  return { id, headers: new Headers({ cookie: response.headers.getSetCookie().map((item) => item.split(";")[0]).join("; ") }) };
}

test("public requests persist, deduplicate, isolate branches and convert atomically", async (t) => {
  const b1 = await prisma.branch.findUniqueOrThrow({ where: { code: "B1" } });
  const b2 = await prisma.branch.findUniqueOrThrow({ where: { code: "B2" } });
  const patient = await prisma.patient.findUniqueOrThrow({ where: { patientNumber: "SYN-0001" } });
  const doctor = await prisma.staffProfile.findUniqueOrThrow({ where: { userId: "synthetic-dentist-b1" } });
  const service = await prisma.service.findFirstOrThrow({ where: { active: true } });
  const own = await staff("RECEPTIONIST", b1.id);
  const other = await staff("RECEPTIONIST", b2.id);
  const cashier = await staff("CASHIER", b1.id);
  const central = await staff("SUPER_ADMIN", null);
  const input = { branch: b1.id, service: service.id, date: nepalToday(), time: "morning", name: "Synthetic Patient One", phone, note: "Synthetic request test", acknowledged: true, idempotencyKey: randomUUID() };
  let requestId = "";
  await prisma.branch.update({ where: { id: b1.id }, data: { publicListed: true } });
  try {
    await t.test("anonymous submission validates and creates exactly one request under retry/concurrency", async () => {
      assert.equal((await submit(req("/api/public/appointment-requests", "POST", { ...input, date: "2026-02-30" }))).status, 400);
      assert.equal((await submit(req("/api/public/appointment-requests", "POST", { ...input, branch: "missing" }))).status, 400);
      assert.equal((await submit(req("/api/public/appointment-requests", "POST", { ...input, website: "spam" }))).status, 400);
      assert.equal((await submit(req("/api/public/appointment-requests", "POST", { ...input, acknowledged: false }))).status, 400);
      assert.equal((await submit(new Request(`${base}/api/public/appointment-requests`, { method: "POST", body: "x".repeat(9000) }))).status, 413);
      const crossOrigin = req("/api/public/appointment-requests", "POST", input); crossOrigin.headers.set("origin", "https://outside.invalid");
      assert.equal((await submit(crossOrigin)).status, 403);
      const responses = await Promise.all([submit(req("/api/public/appointment-requests", "POST", input)), submit(req("/api/public/appointment-requests", "POST", input))]);
      for (const response of responses) assert.equal(response.status, 201, await response.clone().text());
      const receipts = await Promise.all(responses.map((response) => response.json()));
      assert.equal(receipts[0].receipt.reference, receipts[1].receipt.reference);
      assert.deepEqual(Object.keys(receipts[0].receipt).sort(), ["createdAt", "reference", "status"]);
      assert.equal(await prisma.appointmentRequest.count({ where: { idempotencyKey: input.idempotencyKey } }), 1);
      requestId = (await prisma.appointmentRequest.findUniqueOrThrow({ where: { idempotencyKey: input.idempotencyKey } })).id;
      assert.equal((await submit(req("/api/public/appointment-requests", "POST", { ...input, name: "Changed synthetic name" }))).status, 409);
    });
    await t.test("staff queue requires permission and enforces branch scope", async () => {
      assert.equal((await list(req("/api/appointment-requests"))).status, 401);
      assert.equal((await list(req("/api/appointment-requests", "GET", undefined, cashier.headers))).status, 403);
      assert.equal((await list(req(`/api/appointment-requests?branchId=${b1.id}`, "GET", undefined, other.headers))).status, 403);
      const ownBody = await (await list(req("/api/appointment-requests", "GET", undefined, own.headers))).json();
      assert.ok(ownBody.requests.some((item: { id: string }) => item.id === requestId));
      const otherBody = await (await list(req("/api/appointment-requests", "GET", undefined, other.headers))).json();
      assert.ok(!otherBody.requests.some((item: { id: string }) => item.id === requestId));
      assert.ok((await (await list(req("/api/appointment-requests", "GET", undefined, central.headers))).json()).requests.some((item: { id: string }) => item.id === requestId));
      assert.equal((await decline(req(`/api/appointment-requests/${requestId}`, "PATCH", { action: "decline" }, other.headers), { params: Promise.resolve({ id: requestId }) })).status, 403);
      const foreignRegistration = await prisma.branchPatient.findFirstOrThrow({ where: { branchId: b2.id } });
      const foreignDoctor = await prisma.staffProfile.findUniqueOrThrow({ where: { userId: "synthetic-dentist-b2" } });
      assert.equal((await book(req("/api/appointments", "POST", { branchId: b2.id, patientId: foreignRegistration.patientId, doctorId: foreignDoctor.id, serviceId: service.id,
        date: input.date, startTime: "22:00", endTime: "22:20", requestId, confirmPatientMatch: true }, other.headers))).status, 403);
    });
    const booking = { branchId: b1.id, patientId: patient.id, doctorId: doctor.id, serviceId: service.id, date: input.date, startTime: "22:00", endTime: "22:20", requestId, confirmPatientMatch: true as const };
    await t.test("confirmation attestation and transaction rollback preserve the pending request", async () => {
      assert.equal((await book(req("/api/appointments", "POST", { ...booking, confirmPatientMatch: undefined }, own.headers))).status, 400);
      await assert.rejects(createAppointment({ userId: "nonexistent-synthetic-actor", branchId: b1.id, isCentral: false, roleCode: "RECEPTIONIST", permissions: new Set(["appointments.write"]) }, booking));
      assert.equal((await prisma.appointmentRequest.findUniqueOrThrow({ where: { id: requestId } })).status, "PENDING");
      assert.equal(await prisma.appointment.count({ where: { requestId } }), 0);
    });
    await t.test("concurrent reviews produce one confirmed appointment and an audited request", async () => {
      const responses = await Promise.all([book(req("/api/appointments", "POST", booking, own.headers)), book(req("/api/appointments", "POST", booking, own.headers))]);
      assert.deepEqual(responses.map((response) => response.status).sort(), [201, 409]);
      assert.equal(await prisma.appointment.count({ where: { requestId } }), 1);
      assert.equal((await prisma.appointmentRequest.findUniqueOrThrow({ where: { id: requestId } })).status, "CONFIRMED");
      assert.equal(await prisma.auditEvent.count({ where: { subjectId: requestId, action: "appointment-request.confirmed" } }), 1);
      assert.equal((await decline(req(`/api/appointment-requests/${requestId}`, "PATCH", { action: "decline" }, own.headers), { params: Promise.resolve({ id: requestId }) })).status, 409);
    });
    await t.test("overlap leaves a second request pending; decline persists", async () => {
      const second = { ...input, idempotencyKey: randomUUID() };
      assert.equal((await submit(req("/api/public/appointment-requests", "POST", second))).status, 201);
      const row = await prisma.appointmentRequest.findUniqueOrThrow({ where: { idempotencyKey: second.idempotencyKey } });
      assert.equal((await book(req("/api/appointments", "POST", { ...booking, requestId: row.id }, own.headers))).status, 409);
      assert.equal((await prisma.appointmentRequest.findUniqueOrThrow({ where: { id: row.id } })).status, "PENDING");
      assert.equal((await decline(req(`/api/appointment-requests/${row.id}`, "PATCH", { action: "decline" }, own.headers), { params: Promise.resolve({ id: row.id }) })).status, 200);
      assert.equal((await prisma.appointmentRequest.findUniqueOrThrow({ where: { id: row.id } })).status, "DECLINED");
    });
    await t.test("persistent per-phone submission limit rejects excessive new requests", async () => {
      for (let i = 0; i < 5; i++) assert.equal((await submit(req("/api/public/appointment-requests", "POST", { ...input, phone: ratePhone, idempotencyKey: randomUUID() }))).status, 201);
      assert.equal((await submit(req("/api/public/appointment-requests", "POST", { ...input, phone: ratePhone, idempotencyKey: randomUUID() }))).status, 429);
    });
  } finally {
    await prisma.branch.update({ where: { id: b1.id }, data: { publicListed: b1.publicListed } });
    const requests = await prisma.appointmentRequest.findMany({ where: { patientPhone: { in: [phone, ratePhone] } }, select: { id: true } });
    const appointments = await prisma.appointment.findMany({ where: { requestId: { in: requests.map((item) => item.id) } }, select: { id: true } });
    await prisma.auditEvent.deleteMany({ where: { OR: [{ actorId: { in: users } }, { subjectId: { in: [...requests, ...appointments].map((item) => item.id) } }] } });
    await prisma.appointment.deleteMany({ where: { id: { in: appointments.map((item) => item.id) } } });
    await prisma.appointmentRequest.deleteMany({ where: { id: { in: requests.map((item) => item.id) } } });
    await prisma.session.deleteMany({ where: { userId: { in: users } } });
    await prisma.account.deleteMany({ where: { userId: { in: users } } });
    await prisma.user.deleteMany({ where: { id: { in: users } } });
    await prisma.$disconnect();
  }
});
