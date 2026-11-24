import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { hashPassword } from "better-auth/crypto";
import { auth } from "../../src/server/auth/auth";
import { prisma } from "../../src/server/db/prisma";
import { requireAccess } from "../../src/server/access/access";
import { updateAppointment } from "../../src/server/scheduling/appointments";
import { updateVisit } from "../../src/server/visits/visits";
import { POST as postAppointment } from "../../src/app/api/appointments/route";
import { PATCH as patchAppointment } from "../../src/app/api/appointments/[id]/route";
import { GET as getVisits, POST as postVisit } from "../../src/app/api/visits/route";
import { GET as getVisit, PATCH as patchVisit } from "../../src/app/api/visits/[id]/route";

const baseURL = process.env.BETTER_AUTH_URL;
if (!baseURL) throw new Error("BETTER_AUTH_URL is required for visit tests.");
const date = "2036-06-12";
const password = "SyntheticVisits!123456789";

function request(path: string, method: string, body?: object, headers = new Headers()) {
  return new Request(`${baseURL}${path}`, {
    method, headers: { ...Object.fromEntries(headers), ...(body ? { "content-type": "application/json" } : {}) },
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
const detail = (id: string, headers: Headers) => getVisit(request(`/api/visits/${id}`, "GET", undefined, headers), { params: Promise.resolve({ id }) });
const change = (id: string, action: string, headers: Headers) => patchVisit(request(`/api/visits/${id}`, "PATCH", { action }, headers), { params: Promise.resolve({ id }) });

test("visits persist from check-in and enforce lifecycle, scope, integrity and retries", async (t) => {
  const [branch1, branch2, patient, receptionistRole, dentistRole, doctor1] = await Promise.all([
    prisma.branch.findUniqueOrThrow({ where: { code: "B1" } }),
    prisma.branch.findUniqueOrThrow({ where: { code: "B2" } }),
    prisma.patient.findUniqueOrThrow({ where: { patientNumber: "SYN-0001" } }),
    prisma.role.findUniqueOrThrow({ where: { code: "RECEPTIONIST" } }),
    prisma.role.findUniqueOrThrow({ where: { code: "DENTIST" } }),
    prisma.staffProfile.findUniqueOrThrow({ where: { userId: "synthetic-dentist-b1" } }),
  ]);
  const users: string[] = [];
  const appointmentIds: string[] = [];
  try {
    for (const [branchId, roleId] of [[branch1.id, receptionistRole.id], [branch1.id, dentistRole.id], [branch2.id, dentistRole.id]]) {
      const id = randomUUID(); users.push(id);
      await prisma.user.create({ data: {
        id, name: "Synthetic visit staff", email: `${id}@example.invalid`, roleId, branchId,
        accounts: { create: { id: randomUUID(), providerId: "credential", accountId: id, password: await hashPassword(password) } },
      } });
    }
    const reception = await signIn(`${users[0]}@example.invalid`);
    const clinical = await signIn(`${users[1]}@example.invalid`);
    const other = await signIn(`${users[2]}@example.invalid`);
    const makeAppointment = async (startTime: string, endTime: string) => {
      const response = await postAppointment(request("/api/appointments", "POST", {
        branchId: branch1.id, patientId: patient.id, doctorId: doctor1.id, date, startTime, endTime,
      }, reception));
      assert.equal(response.status, 201, await response.clone().text());
      const item = ((await response.json()) as { appointment: { id: string; updatedAt: string } }).appointment;
      appointmentIds.push(item.id);
      return item;
    };
    const appointment = await makeAppointment("08:00", "08:30");

    await t.test("invalid and unauthorized creation does not write a visit", async () => {
      assert.equal((await getVisits(request("/api/visits", "GET"))).status, 401);
      assert.equal((await postVisit(request("/api/visits", "POST", { appointmentId: appointment.id }))).status, 401);
      assert.equal((await getVisits(request("/api/visits", "GET", undefined, reception))).status, 403);
      assert.equal((await postVisit(request("/api/visits", "POST", { appointmentId: appointment.id }, reception))).status, 403);
      assert.equal((await postVisit(request("/api/visits", "POST", { appointmentId: appointment.id }, other))).status, 403);
      assert.equal((await postVisit(request("/api/visits", "POST", { appointmentId: "" }, clinical))).status, 400);
      assert.equal((await postVisit(request("/api/visits", "POST", { appointmentId: randomUUID() }, clinical))).status, 404);
      assert.equal((await postVisit(request("/api/visits", "POST", { appointmentId: appointment.id }, clinical))).status, 409);
      assert.equal(await prisma.visit.count({ where: { appointmentId: appointment.id } }), 0);
    });

    let visitId = "";
    await t.test("concurrent check-in is idempotent and preserves appointment relationships", async () => {
      const body = { action: "status", status: "CHECKED_IN", expectedUpdatedAt: appointment.updatedAt };
      const checkIn = () => patchAppointment(request(`/api/appointments/${appointment.id}`, "PATCH", body, reception), { params: Promise.resolve({ id: appointment.id }) });
      const results = await Promise.all([checkIn(), checkIn()]);
      assert.deepEqual(results.map((result) => result.status), [200, 200]);
      assert.equal((await checkIn()).status, 200);
      const visit = await prisma.visit.findUniqueOrThrow({ where: { appointmentId: appointment.id } });
      visitId = visit.id;
      assert.equal(await prisma.visit.count({ where: { appointmentId: appointment.id } }), 1);
      assert.equal(visit.branchId, branch1.id);
      assert.equal(visit.patientId, patient.id);
      assert.equal(visit.doctorId, doctor1.id);
      assert.equal(visit.visitDate.toISOString().slice(0, 10), date);
      assert.equal((await postVisit(request("/api/visits", "POST", { appointmentId: appointment.id }, clinical))).status, 200);
      assert.equal(await prisma.visit.count({ where: { appointmentId: appointment.id } }), 1);
    });

    await t.test("branch-scoped retrieval and persistent visit history", async () => {
      assert.equal((await detail(visitId, other)).status, 403);
      assert.equal((await change(visitId, "start", other)).status, 403);
      assert.equal((await getVisits(request(`/api/visits?branchId=${branch1.id}`, "GET", undefined, other))).status, 403);
      const result = await getVisits(request(`/api/visits?patientId=${patient.id}`, "GET", undefined, clinical));
      assert.equal(result.status, 200);
      const body = (await result.json()) as { visits: { id: string; status: string }[] };
      assert.ok(body.visits.some((visit) => visit.id === visitId && visit.status === "CHECKED_IN"));
      const different = await getVisits(request(`/api/visits?patientId=${patient.id}`, "GET", undefined, other));
      assert.equal(different.status, 200);
      assert.ok(!((await different.json()) as { visits: { id: string }[] }).visits.some((visit) => visit.id === visitId));
    });

    await t.test("lifecycle transitions update visit and appointment together", async () => {
      assert.equal((await change(visitId, "complete", clinical)).status, 409);
      assert.equal((await change(visitId, "wrong", clinical)).status, 400);
      const started = await change(visitId, "start", clinical);
      assert.equal(started.status, 200, await started.clone().text());
      assert.equal(((await started.json()) as { visit: { status: string } }).visit.status, "IN_PROGRESS");
      assert.equal((await prisma.appointment.findUniqueOrThrow({ where: { id: appointment.id } })).status, "IN_TREATMENT");
      assert.equal((await change(visitId, "start", clinical)).status, 409);
      const completed = await change(visitId, "complete", clinical);
      assert.equal(completed.status, 200, await completed.clone().text());
      assert.equal(((await completed.json()) as { visit: { status: string } }).visit.status, "COMPLETED");
      assert.equal((await prisma.appointment.findUniqueOrThrow({ where: { id: appointment.id } })).status, "COMPLETED");
      assert.equal((await change(visitId, "complete", clinical)).status, 409);
      const refreshed = await detail(visitId, clinical);
      assert.equal(refreshed.status, 200);
      assert.equal(((await refreshed.json()) as { visit: { status: string } }).visit.status, "COMPLETED");
    });

    await t.test("failed transition leaves both records unchanged", async () => {
      const second = await makeAppointment("08:30", "09:00");
      const checked = await patchAppointment(request(`/api/appointments/${second.id}`, "PATCH", {
        action: "status", status: "CHECKED_IN", expectedUpdatedAt: second.updatedAt,
      }, reception), { params: Promise.resolve({ id: second.id }) });
      assert.equal(checked.status, 200);
      const secondVisit = await prisma.visit.findUniqueOrThrow({ where: { appointmentId: second.id } });
      await prisma.appointment.update({ where: { id: second.id }, data: { status: "NO_SHOW" } });
      assert.equal((await change(secondVisit.id, "start", clinical)).status, 409);
      assert.equal((await prisma.visit.findUniqueOrThrow({ where: { id: secondVisit.id } })).startedAt, null);
      assert.equal((await prisma.appointment.findUniqueOrThrow({ where: { id: second.id } })).status, "NO_SHOW");
    });

    await t.test("audit failure rolls back check-in creation and visit lifecycle writes", async () => {
      const candidate = await makeAppointment("09:00", "09:30");
      const receptionAccess = await requireAccess(reception, "appointments.write");
      const clinicalAccess = await requireAccess(clinical, "clinical.write");
      // An absent synthetic actor forces the audit foreign key to fail after
      // related writes, without changing schema or mocking PostgreSQL.
      const missingActor = randomUUID();
      const auditForeignKeyFailure = (error: unknown) =>
        typeof error === "object" && error !== null && "code" in error && error.code === "P2003";
      await assert.rejects(updateAppointment({ ...receptionAccess, userId: missingActor }, candidate.id, {
        action: "status", status: "CHECKED_IN", expectedUpdatedAt: candidate.updatedAt,
      }), auditForeignKeyFailure);
      const unchanged = await prisma.appointment.findUniqueOrThrow({ where: { id: candidate.id } });
      assert.equal(unchanged.status, "CONFIRMED");
      assert.equal(unchanged.updatedAt.toISOString(), candidate.updatedAt);
      assert.equal(await prisma.visit.count({ where: { appointmentId: candidate.id } }), 0);
      assert.equal(await prisma.auditEvent.count({ where: { subjectId: candidate.id, action: "appointment.checked_in" } }), 0);

      await updateAppointment(receptionAccess, candidate.id, {
        action: "status", status: "CHECKED_IN", expectedUpdatedAt: candidate.updatedAt,
      });
      const createdVisit = await prisma.visit.findUniqueOrThrow({ where: { appointmentId: candidate.id } });
      await assert.rejects(updateVisit({ ...clinicalAccess, userId: missingActor }, createdVisit.id, { action: "start" }), auditForeignKeyFailure);
      assert.equal((await prisma.appointment.findUniqueOrThrow({ where: { id: candidate.id } })).status, "CHECKED_IN");
      const rolledBack = await prisma.visit.findUniqueOrThrow({ where: { id: createdVisit.id } });
      assert.equal(rolledBack.startedAt, null);
      assert.equal(rolledBack.completedAt, null);
      assert.equal(await prisma.auditEvent.count({ where: { subjectId: createdVisit.id, action: "visit.started" } }), 0);
    });

    await t.test("walk-in visits persist without appointment, support start/complete lifecycle and idempotency", async () => {
      // 1. Walk-in visit creation by reception
      const walkInResponse = await postVisit(request("/api/visits", "POST", {
        patientId: patient.id, doctorId: doctor1.id, branchId: branch1.id, visitDate: date,
      }, reception));
      assert.equal(walkInResponse.status, 200);
      const walkInData = (await walkInResponse.json()) as { visit: { id: string; type: string; appointmentId: string | null; status: string } };
      assert.ok(walkInData.visit.id);
      assert.equal(walkInData.visit.type, "WALK_IN");
      assert.equal(walkInData.visit.appointmentId, null);
      assert.equal(walkInData.visit.status, "CHECKED_IN");

      // 2. Idempotent walk-in: second attempt returns existing uncompleted walk-in visit
      const secondAttempt = await postVisit(request("/api/visits", "POST", {
        patientId: patient.id, doctorId: doctor1.id, branchId: branch1.id, visitDate: date,
      }, reception));
      assert.equal(secondAttempt.status, 200);
      const secondData = (await secondAttempt.json()) as { visit: { id: string } };
      assert.equal(secondData.visit.id, walkInData.visit.id);

      // 3. Clinical start walk-in
      const startRes = await change(walkInData.visit.id, "start", clinical);
      assert.equal(startRes.status, 200);
      const started = (await startRes.json()) as { visit: { status: string; startedAt: string | null } };
      assert.equal(started.visit.status, "IN_PROGRESS");
      assert.ok(started.visit.startedAt);

      // 4. Clinical complete walk-in
      const completeRes = await change(walkInData.visit.id, "complete", clinical);
      assert.equal(completeRes.status, 200);
      const completed = (await completeRes.json()) as { visit: { status: string; completedAt: string | null } };
      assert.equal(completed.visit.status, "COMPLETED");
      assert.ok(completed.visit.completedAt);

      // Cleanup walk-in
      await prisma.auditEvent.deleteMany({ where: { subjectId: walkInData.visit.id } });
      await prisma.visit.delete({ where: { id: walkInData.visit.id } });
    });
  } finally {
    const visits = await prisma.visit.findMany({ where: { appointmentId: { in: appointmentIds } }, select: { id: true } });
    await prisma.auditEvent.deleteMany({ where: { subjectId: { in: [...appointmentIds, ...visits.map((visit) => visit.id)] } } });
    await prisma.visit.deleteMany({ where: { appointmentId: { in: appointmentIds } } });
    await prisma.appointment.deleteMany({ where: { id: { in: appointmentIds } } });
    await prisma.session.deleteMany({ where: { userId: { in: users } } });
    await prisma.account.deleteMany({ where: { userId: { in: users } } });
    await prisma.user.deleteMany({ where: { id: { in: users } } });
  }
});
