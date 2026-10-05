import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { hashPassword } from "better-auth/crypto";
import { auth } from "../../src/server/auth/auth";
import { prisma } from "../../src/server/db/prisma";
import { GET as readRx, POST as postRx } from "../../src/app/api/prescriptions/route";
import { GET as readFollowUps, POST as postFollowUp } from "../../src/app/api/follow-ups/route";
import { PATCH as patchFollowUp } from "../../src/app/api/follow-ups/[id]/route";

const baseURL = process.env.BETTER_AUTH_URL;
if (!baseURL) throw new Error("BETTER_AUTH_URL is required for prescription tests.");
const password = "SyntheticPrescription!123456789";
const date = new Date("2036-10-14T00:00:00.000Z");

function request(path: string, method: string, body?: object, cookie?: Headers) {
  return new Request(`${baseURL}${path}`, {
    method, headers: { ...Object.fromEntries(cookie ?? new Headers()), ...(body ? { "content-type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}
async function signIn(email: string) {
  const response = await auth.handler(new Request(`${baseURL}/api/auth/sign-in/email`, {
    method: "POST", headers: { "content-type": "application/json", origin: baseURL! },
    body: JSON.stringify({ email, password }),
  }));
  assert.equal(response.status, 200, await response.clone().text());
  return new Headers({ cookie: response.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ") });
}
const params = (id: string) => ({ params: Promise.resolve({ id }) });

test("saved prescriptions and follow-ups enforce clinical ownership and status", async (t) => {
  const [b1, b2, patient, otherPatient, dentistRole, receptionistRole, adminRole] = await Promise.all([
    prisma.branch.findUniqueOrThrow({ where: { code: "B1" } }),
    prisma.branch.findUniqueOrThrow({ where: { code: "B2" } }),
    prisma.patient.findUniqueOrThrow({ where: { patientNumber: "SYN-0001" } }),
    prisma.patient.findUniqueOrThrow({ where: { patientNumber: "SYN-0002" } }),
    prisma.role.findUniqueOrThrow({ where: { code: "DENTIST" } }),
    prisma.role.findUniqueOrThrow({ where: { code: "RECEPTIONIST" } }),
    prisma.role.findUniqueOrThrow({ where: { code: "BRANCH_ADMIN" } }),
  ]);
  const users: string[] = [], staffIds: string[] = [], visits: string[] = [], rxIds: string[] = [], followIds: string[] = [];
  try {
    for (const [branchId, roleId, makeProfile] of [
      [b1.id, dentistRole.id, true], [b2.id, dentistRole.id, true],
      [b1.id, receptionistRole.id, false], [b1.id, adminRole.id, false],
    ] as const) {
      const id = randomUUID(); users.push(id);
      await prisma.user.create({ data: {
        id, name: "Synthetic clinical test staff", email: `${id}@example.invalid`, branchId, roleId,
        accounts: { create: { id: randomUUID(), providerId: "credential", accountId: id, password: await hashPassword(password) } },
      } });
      if (makeProfile) staffIds.push((await prisma.staffProfile.create({ data: { userId: id, branchId, designation: "Dentist" } })).id);
    }
    const clinical = await signIn(`${users[0]}@example.invalid`);
    const otherBranch = await signIn(`${users[1]}@example.invalid`);
    const reception = await signIn(`${users[2]}@example.invalid`);
    const branchAdmin = await signIn(`${users[3]}@example.invalid`);
    for (const [branchId, doctorId] of [[b1.id, staffIds[0]], [b1.id, staffIds[0]], [b2.id, staffIds[1]]]) {
      visits.push((await prisma.visit.create({ data: { branchId, patientId: patient.id, doctorId, visitDate: date } })).id);
    }
    const medicines = [
      { name: "Synthetic medicine A", dosage: "Synthetic dose A", frequency: "Synthetic frequency A", duration: "Synthetic duration A", instructions: "Synthetic instructions A" },
      { name: "Synthetic medicine B", dosage: "Synthetic dose B", frequency: "Synthetic frequency B", duration: "Synthetic duration B" },
    ];
    const rxInput = { visitId: visits[0], medicines, notes: "Synthetic general instructions" };

    await t.test("prescription access, validation and spoofing", async () => {
      assert.equal((await readRx(request(`/api/prescriptions?visitId=${visits[0]}`, "GET"))).status, 401);
      assert.equal((await postRx(request("/api/prescriptions", "POST", rxInput))).status, 401);
      assert.equal((await postRx(request("/api/prescriptions", "POST", rxInput, reception))).status, 403);
      assert.equal((await postRx(request("/api/prescriptions", "POST", rxInput, branchAdmin))).status, 403);
      assert.equal((await readRx(request(`/api/prescriptions?visitId=${visits[0]}`, "GET", undefined, otherBranch))).status, 403);
      assert.equal((await postRx(request("/api/prescriptions", "POST", rxInput, otherBranch))).status, 403);
      assert.equal((await postRx(request("/api/prescriptions", "POST", { ...rxInput, visitId: randomUUID() }, clinical))).status, 404);
      assert.equal((await postRx(request("/api/prescriptions", "POST", { ...rxInput, authorId: users[1] }, clinical))).status, 400);
      assert.equal((await postRx(request("/api/prescriptions", "POST", { ...rxInput, patientId: otherPatient.id }, clinical))).status, 400);
      assert.equal((await postRx(request("/api/prescriptions", "POST", { ...rxInput, medicines: [{ ...medicines[0], dosage: " " }] }, clinical))).status, 400);
      assert.equal(await prisma.prescription.count({ where: { visitId: visits[0] } }), 0);
    });

    await t.test("multiple medicines, persistence, attribution, history and audit", async () => {
      const response = await postRx(request("/api/prescriptions", "POST", rxInput, clinical));
      assert.equal(response.status, 201, await response.clone().text());
      const saved = (await response.json() as { prescription: { id: string; authorId: string; doctorId: string; patientId: string; branchId: string; medicines: unknown[] } }).prescription;
      rxIds.push(saved.id);
      assert.equal(saved.authorId, users[0]); assert.equal(saved.doctorId, staffIds[0]);
      assert.equal(saved.patientId, patient.id); assert.equal(saved.branchId, b1.id);
      assert.equal(saved.medicines.length, 2);
      assert.equal(await prisma.prescriptionItem.count({ where: { prescriptionId: saved.id } }), 2);
      assert.equal(await prisma.auditEvent.count({ where: { action: "prescription.created", subjectId: saved.id, actorId: users[0] } }), 1);
      assert.equal((await readRx(request(`/api/prescriptions?visitId=${visits[0]}`, "GET", undefined, clinical))).status, 200);
      const previous = await postRx(request("/api/prescriptions", "POST", { ...rxInput, visitId: visits[1] }, clinical));
      assert.equal(previous.status, 201);
      rxIds.push((await previous.json() as { prescription: { id: string } }).prescription.id);
      const body = await (await readRx(request(`/api/prescriptions?visitId=${visits[1]}`, "GET", undefined, clinical))).json() as { history: { id: string }[] };
      assert.ok(body.history.some((row) => row.id === saved.id));
      const cross = await (await readRx(request(`/api/prescriptions?visitId=${visits[2]}`, "GET", undefined, otherBranch))).json() as { history: unknown[] };
      assert.deepEqual(cross.history, []);
      await assert.rejects(prisma.prescription.create({ data: {
        visitId: visits[0], branchId: b1.id, patientId: otherPatient.id,
        doctorId: staffIds[0], authorId: users[0], date,
      } }), (error: unknown) => typeof error === "object" && error !== null && "code" in error && error.code === "P2003");
    });

    await t.test("follow-up access and ownership", async () => {
      const body = { visitId: visits[0], date: "2036-11-14", reason: "Synthetic review", instructions: "Synthetic home advice" };
      assert.equal((await readFollowUps(request(`/api/follow-ups?visitId=${visits[0]}`, "GET"))).status, 401);
      assert.equal((await postFollowUp(request("/api/follow-ups", "POST", body))).status, 401);
      assert.equal((await postFollowUp(request("/api/follow-ups", "POST", body, reception))).status, 403);
      assert.equal((await readFollowUps(request(`/api/follow-ups?visitId=${visits[0]}`, "GET", undefined, otherBranch))).status, 403);
      assert.equal((await postFollowUp(request("/api/follow-ups", "POST", body, otherBranch))).status, 403);
      assert.equal((await postFollowUp(request("/api/follow-ups", "POST", { ...body, visitId: randomUUID() }, clinical))).status, 404);
      assert.equal((await postFollowUp(request("/api/follow-ups", "POST", { ...body, patientId: otherPatient.id }, clinical))).status, 400);
      assert.equal((await postFollowUp(request("/api/follow-ups", "POST", { ...body, authorId: users[1] }, clinical))).status, 400);
      assert.equal((await postFollowUp(request("/api/follow-ups", "POST", { ...body, date: "bad" }, clinical))).status, 400);
    });

    await t.test("follow-up persistence, status, audit and branch history", async () => {
      const input = { visitId: visits[0], date: "2036-11-14", reason: "Synthetic review", instructions: "Synthetic home advice" };
      const created = await postFollowUp(request("/api/follow-ups", "POST", input, clinical));
      assert.equal(created.status, 201, await created.clone().text());
      const saved = (await created.json() as { followUp: { id: string; authorId: string; doctorId: string; patientId: string; branchId: string; status: string } }).followUp;
      followIds.push(saved.id);
      assert.equal(saved.authorId, users[0]); assert.equal(saved.doctorId, staffIds[0]);
      assert.equal(saved.patientId, patient.id); assert.equal(saved.branchId, b1.id); assert.equal(saved.status, "SCHEDULED");
      assert.equal(await prisma.auditEvent.count({ where: { action: "follow_up.created", subjectId: saved.id, actorId: users[0] } }), 1);
      assert.equal((await patchFollowUp(request(`/api/follow-ups/${saved.id}`, "PATCH", { status: "COMPLETED" }, otherBranch), params(saved.id))).status, 403);
      assert.equal((await patchFollowUp(request(`/api/follow-ups/${saved.id}`, "PATCH", { status: "SCHEDULED" }, clinical), params(saved.id))).status, 400);
      assert.equal((await patchFollowUp(request(`/api/follow-ups/${saved.id}`, "PATCH", { status: "COMPLETED" }, clinical), params(saved.id))).status, 200);
      assert.equal((await patchFollowUp(request(`/api/follow-ups/${saved.id}`, "PATCH", { status: "CANCELLED" }, clinical), params(saved.id))).status, 409);
      assert.equal((await prisma.followUp.findUniqueOrThrow({ where: { id: saved.id } })).status, "COMPLETED");
      assert.equal(await prisma.auditEvent.count({ where: { action: "follow_up.status_changed", subjectId: saved.id, actorId: users[0] } }), 1);
      const read = await readFollowUps(request(`/api/follow-ups?visitId=${visits[0]}`, "GET", undefined, clinical));
      assert.equal((await read.json() as { followUps: { status: string }[] }).followUps[0].status, "COMPLETED");
      const other = await readFollowUps(request(`/api/follow-ups?visitId=${visits[2]}`, "GET", undefined, otherBranch));
      assert.deepEqual((await other.json() as { history: unknown[] }).history, []);
      const previous = await postFollowUp(request("/api/follow-ups", "POST", { ...input, visitId: visits[1] }, clinical));
      assert.equal(previous.status, 201);
      followIds.push((await previous.json() as { followUp: { id: string } }).followUp.id);
      const history = await (await readFollowUps(request(`/api/follow-ups?visitId=${visits[1]}`, "GET", undefined, clinical))).json() as { history: { id: string }[] };
      assert.ok(history.history.some((item) => item.id === saved.id));
      await assert.rejects(prisma.followUp.create({ data: {
        visitId: visits[0], branchId: b1.id, patientId: otherPatient.id,
        doctorId: staffIds[0], authorId: users[0], date, reason: "Invalid synthetic follow-up",
      } }), (error: unknown) => typeof error === "object" && error !== null && "code" in error && error.code === "P2003");
    });
  } finally {
    await prisma.auditEvent.deleteMany({ where: { OR: [{ subjectId: { in: [...rxIds, ...followIds] } }, { actorId: { in: users } }] } });
    await prisma.prescriptionItem.deleteMany({ where: { prescriptionId: { in: rxIds } } });
    await prisma.prescription.deleteMany({ where: { id: { in: rxIds } } });
    await prisma.followUp.deleteMany({ where: { id: { in: followIds } } });
    await prisma.visit.deleteMany({ where: { id: { in: visits } } });
    await prisma.session.deleteMany({ where: { userId: { in: users } } });
    await prisma.account.deleteMany({ where: { userId: { in: users } } });
    await prisma.staffProfile.deleteMany({ where: { id: { in: staffIds } } });
    await prisma.user.deleteMany({ where: { id: { in: users } } });
  }
});
