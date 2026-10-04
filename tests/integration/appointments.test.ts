import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { hashPassword } from "better-auth/crypto";
import { auth } from "../../src/server/auth/auth";
import { prisma } from "../../src/server/db/prisma";
import { GET as getAppointments, POST as postAppointment } from "../../src/app/api/appointments/route";
import { GET as getOptions } from "../../src/app/api/appointments/options/route";
import { PATCH as patchAppointment } from "../../src/app/api/appointments/[id]/route";

const baseURL = process.env.BETTER_AUTH_URL;
if (!baseURL) throw new Error("BETTER_AUTH_URL is required for scheduling tests.");
const date = "2035-04-18";

function request(path: string, method: string, body?: object, headers = new Headers()) {
  return new Request(`${baseURL}${path}`, {
    method,
    headers: { ...Object.fromEntries(headers), ...(body ? { "content-type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

async function signIn(email: string, password: string) {
  const response = await auth.handler(new Request(`${baseURL}/api/auth/sign-in/email`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: baseURL! },
    body: JSON.stringify({ email, password }),
  }));
  assert.equal(response.status, 200, await response.clone().text());
  return new Headers({ cookie: response.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ") });
}

async function update(id: string, body: object, headers: Headers) {
  return patchAppointment(request(`/api/appointments/${id}`, "PATCH", body, headers), {
    params: Promise.resolve({ id }),
  });
}

test("persistent scheduling enforces branch, dentist, overlap, concurrency, cancellation and status rules", async (t) => {
  const [branch1, branch2, patient1, patient2, receptionist, dentistRole, doctor2] = await Promise.all([
    prisma.branch.findUniqueOrThrow({ where: { code: "B1" } }),
    prisma.branch.findUniqueOrThrow({ where: { code: "B2" } }),
    prisma.patient.findUniqueOrThrow({ where: { patientNumber: "SYN-0001" } }),
    prisma.patient.findUniqueOrThrow({ where: { patientNumber: "SYN-0002" } }),
    prisma.role.findUniqueOrThrow({ where: { code: "RECEPTIONIST" } }),
    prisma.role.findUniqueOrThrow({ where: { code: "DENTIST" } }),
    prisma.staffProfile.findUniqueOrThrow({ where: { userId: "synthetic-dentist-b2" } }),
  ]);
  const password = "SyntheticSchedule!123456789";
  const users: string[] = [];
  const appointmentIds: string[] = [];
  let doctorId = "";
  try {
    for (const [branchId, roleId] of [
      [branch1.id, receptionist.id],
      [branch2.id, receptionist.id],
      [branch1.id, dentistRole.id],
    ] as const) {
      const id = randomUUID();
      users.push(id);
      await prisma.user.create({ data: {
        id, name: "Synthetic scheduling staff", email: `${id}@example.invalid`,
        roleId, branchId,
        accounts: { create: {
          id: randomUUID(), providerId: "credential", accountId: id,
          password: await hashPassword(password),
        } },
      } });
    }
    const profile = await prisma.staffProfile.create({ data: {
      userId: users[2], branchId: branch1.id, designation: "Dentist",
    } });
    doctorId = profile.id;
    const own = await signIn(`${users[0]}@example.invalid`, password);
    const other = await signIn(`${users[1]}@example.invalid`, password);
    const readOnlyDentist = await signIn(`${users[2]}@example.invalid`, password);
    const base = {
      branchId: branch1.id, patientId: patient1.id, doctorId,
      date, startTime: "09:00", endTime: "09:30",
    };

    await t.test("authentication, permission, branch and input validation", async () => {
      assert.equal((await getAppointments(request(`/api/appointments?date=${date}`, "GET"))).status, 401);
      assert.equal((await postAppointment(request("/api/appointments", "POST", base))).status, 401);
      assert.equal((await postAppointment(request("/api/appointments", "POST", base, readOnlyDentist))).status, 403);
      assert.equal((await getAppointments(request(`/api/appointments?branchId=${branch2.id}`, "GET", undefined, own))).status, 403);
      assert.equal((await getOptions(request(`/api/appointments/options?branchId=${branch2.id}`, "GET", undefined, own))).status, 403);
      assert.equal((await postAppointment(request("/api/appointments", "POST", { ...base, branchId: branch2.id }, own))).status, 403);
      assert.equal((await postAppointment(request("/api/appointments", "POST", { ...base, date: "2035-02-30" }, own))).status, 400);
      assert.equal((await postAppointment(request("/api/appointments", "POST", { ...base, endTime: "08:30" }, own))).status, 400);
      assert.equal((await postAppointment(request("/api/appointments", "POST", { ...base, doctorId: doctor2.id }, own))).status, 400);
      assert.equal((await postAppointment(request("/api/appointments", "POST", { ...base, branchId: branch2.id, doctorId: doctor2.id, patientId: patient2.id }, other))).status, 400);
    });

    let first!: { id: string; updatedAt: string; date: string; startTime: string };
    let adjacent!: { id: string; updatedAt: string };
    await t.test("creation, retrieval and persistence", async () => {
      const created = await postAppointment(request("/api/appointments", "POST", base, own));
      assert.equal(created.status, 201, await created.clone().text());
      first = ((await created.json()) as { appointment: typeof first }).appointment;
      appointmentIds.push(first.id);
      assert.equal(first.date, date);
      assert.equal(first.startTime, "09:00");
      const refreshed = await getAppointments(request(`/api/appointments?date=${date}`, "GET", undefined, own));
      assert.equal(refreshed.status, 200);
      const body = (await refreshed.json()) as { appointments: { id: string }[] };
      assert.ok(body.appointments.some((item) => item.id === first.id));
      const otherBranchView = await getAppointments(request(`/api/appointments?date=${date}`, "GET", undefined, other));
      const otherBody = (await otherBranchView.json()) as { appointments: { id: string }[] };
      assert.ok(!otherBody.appointments.some((item) => item.id === first.id));
      const audit = await prisma.auditEvent.findFirstOrThrow({ where: { subjectId: first.id, action: "appointment.created" } });
      assert.equal(audit.actorId, users[0]);
    });

    await t.test("overlap and concurrent double-booking are rejected, adjacent slots are allowed", async () => {
      const overlap = await postAppointment(request("/api/appointments", "POST", {
        ...base, startTime: "09:15", endTime: "09:45",
      }, own));
      assert.equal(overlap.status, 409, await overlap.clone().text());
      const next = await postAppointment(request("/api/appointments", "POST", {
        ...base, startTime: "09:30", endTime: "10:00",
      }, own));
      assert.equal(next.status, 201, await next.clone().text());
      adjacent = ((await next.json()) as { appointment: typeof adjacent }).appointment;
      appointmentIds.push(adjacent.id);
      const concurrent = await Promise.all([
        postAppointment(request("/api/appointments", "POST", {
          ...base, startTime: "10:00", endTime: "10:30",
        }, own)),
        postAppointment(request("/api/appointments", "POST", {
          ...base, patientId: patient2.id, startTime: "10:00", endTime: "10:30",
        }, own)),
      ]);
      assert.deepEqual(concurrent.map((result) => result.status).sort(), [201, 409]);
      for (const result of concurrent) {
        if (result.status === 201) {
          const body = (await result.json()) as { appointment: { id: string } };
          appointmentIds.push(body.appointment.id);
        }
      }
    });

    await t.test("rescheduling checks conflicts and stale versions", async () => {
      const conflict = await update(adjacent.id, {
        action: "reschedule", doctorId, date, startTime: "09:15", endTime: "09:45",
        expectedUpdatedAt: adjacent.updatedAt,
      }, own);
      assert.equal(conflict.status, 409);
      const moved = await update(adjacent.id, {
        action: "reschedule", doctorId, date, startTime: "10:30", endTime: "11:00",
        expectedUpdatedAt: adjacent.updatedAt,
      }, own);
      assert.equal(moved.status, 200, await moved.clone().text());
      adjacent = ((await moved.json()) as { appointment: typeof adjacent }).appointment;
      const stale = await update(adjacent.id, {
        action: "cancel", expectedUpdatedAt: first.updatedAt,
      }, own);
      assert.equal(stale.status, 409);
      const forbidden = await update(adjacent.id, {
        action: "cancel", expectedUpdatedAt: adjacent.updatedAt,
      }, other);
      assert.equal(forbidden.status, 403);
    });

    await t.test("cancellation and no-show free a slot; checked-in cannot be rescheduled", async () => {
      const cancelled = await update(first.id, { action: "cancel", expectedUpdatedAt: first.updatedAt }, own);
      assert.equal(cancelled.status, 200, await cancelled.clone().text());
      const replacement = await postAppointment(request("/api/appointments", "POST", base, own));
      assert.equal(replacement.status, 201, await replacement.clone().text());
      const replacementBody = (await replacement.json()) as { appointment: { id: string; updatedAt: string } };
      appointmentIds.push(replacementBody.appointment.id);
      const checkedIn = await update(replacementBody.appointment.id, {
        action: "status", status: "CHECKED_IN", expectedUpdatedAt: replacementBody.appointment.updatedAt,
      }, own);
      assert.equal(checkedIn.status, 200);
      const checkedInBody = (await checkedIn.json()) as { appointment: { updatedAt: string } };
      const cannotMove = await update(replacementBody.appointment.id, {
        action: "reschedule", doctorId, date, startTime: "13:00", endTime: "13:30",
        expectedUpdatedAt: checkedInBody.appointment.updatedAt,
      }, own);
      assert.equal(cannotMove.status, 409);
      const noShowCandidate = await postAppointment(request("/api/appointments", "POST", {
        ...base, startTime: "11:00", endTime: "11:30",
      }, own));
      assert.equal(noShowCandidate.status, 201);
      const candidate = ((await noShowCandidate.json()) as { appointment: { id: string; updatedAt: string } }).appointment;
      appointmentIds.push(candidate.id);
      const noShow = await update(candidate.id, {
        action: "status", status: "NO_SHOW", expectedUpdatedAt: candidate.updatedAt,
      }, own);
      assert.equal(noShow.status, 200);
      const reusedSlot = await postAppointment(request("/api/appointments", "POST", {
        ...base, patientId: patient2.id, startTime: "11:00", endTime: "11:30",
      }, own));
      assert.equal(reusedSlot.status, 201, await reusedSlot.clone().text());
      appointmentIds.push(((await reusedSlot.json()) as { appointment: { id: string } }).appointment.id);
    });
  } finally {
    const visits = await prisma.visit.findMany({ where: { appointmentId: { in: appointmentIds } }, select: { id: true } });
    await prisma.auditEvent.deleteMany({ where: { subjectId: { in: visits.map((visit) => visit.id) } } });
    await prisma.visit.deleteMany({ where: { appointmentId: { in: appointmentIds } } });
    await prisma.auditEvent.deleteMany({ where: { subjectId: { in: appointmentIds } } });
    await prisma.appointment.deleteMany({ where: { id: { in: appointmentIds } } });
    if (doctorId) await prisma.staffProfile.delete({ where: { id: doctorId } });
    await prisma.session.deleteMany({ where: { userId: { in: users } } });
    await prisma.account.deleteMany({ where: { userId: { in: users } } });
    await prisma.user.deleteMany({ where: { id: { in: users } } });
  }
});
