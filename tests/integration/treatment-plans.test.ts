import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { hashPassword } from "better-auth/crypto";
import { auth } from "../../src/server/auth/auth";
import { prisma } from "../../src/server/db/prisma";
import { GET as readPlans, POST as postPlan } from "../../src/app/api/treatment-plans/route";
import { PATCH as patchPlan } from "../../src/app/api/treatment-plans/[id]/route";
import { POST as postItem } from "../../src/app/api/treatment-plans/[id]/items/route";
import { PATCH as patchItem } from "../../src/app/api/treatment-items/[id]/route";

const baseURL = process.env.BETTER_AUTH_URL;
if (!baseURL) throw new Error("BETTER_AUTH_URL is required for treatment tests.");
const password = "SyntheticTreatment!123456789";
const date = new Date("2036-09-14T00:00:00.000Z");

function request(path: string, method: string, body?: object, cookie?: Headers) {
  return new Request(`${baseURL}${path}`, {
    method, headers: { ...Object.fromEntries(cookie ?? new Headers()), ...(body ? { "content-type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}
const params = (id: string) => ({ params: Promise.resolve({ id }) });
async function signIn(email: string) {
  const response = await auth.handler(new Request(`${baseURL}/api/auth/sign-in/email`, {
    method: "POST", headers: { "content-type": "application/json", origin: baseURL! },
    body: JSON.stringify({ email, password }),
  }));
  assert.equal(response.status, 200, await response.clone().text());
  return new Headers({ cookie: response.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ") });
}

test("persistent treatment planning keeps visit ownership, branch access and status rules", async (t) => {
  const [b1, b2, patient, otherPatient, doctor1, doctor2, dentistRole, receptionistRole, service] = await Promise.all([
    prisma.branch.findUniqueOrThrow({ where: { code: "B1" } }),
    prisma.branch.findUniqueOrThrow({ where: { code: "B2" } }),
    prisma.patient.findUniqueOrThrow({ where: { patientNumber: "SYN-0001" } }),
    prisma.patient.findUniqueOrThrow({ where: { patientNumber: "SYN-0002" } }),
    prisma.staffProfile.findUniqueOrThrow({ where: { userId: "synthetic-dentist-b1" } }),
    prisma.staffProfile.findUniqueOrThrow({ where: { userId: "synthetic-dentist-b2" } }),
    prisma.role.findUniqueOrThrow({ where: { code: "DENTIST" } }),
    prisma.role.findUniqueOrThrow({ where: { code: "RECEPTIONIST" } }),
    prisma.service.findUniqueOrThrow({ where: { code: "DEMO_CONSULT" } }),
  ]);
  const users: string[] = [], visits: string[] = [], plans: string[] = [], items: string[] = [];
  try {
    for (const [branchId, roleId] of [[b1.id, dentistRole.id], [b2.id, dentistRole.id], [b1.id, receptionistRole.id]]) {
      const id = randomUUID(); users.push(id);
      await prisma.user.create({ data: {
        id, name: "Synthetic treatment staff", email: `${id}@example.invalid`, roleId, branchId,
        accounts: { create: { id: randomUUID(), providerId: "credential", accountId: id, password: await hashPassword(password) } },
      } });
    }
    const clinical = await signIn(`${users[0]}@example.invalid`);
    const otherBranch = await signIn(`${users[1]}@example.invalid`);
    const reception = await signIn(`${users[2]}@example.invalid`);
    for (const [branchId, doctorId] of [[b1.id, doctor1.id], [b1.id, doctor1.id], [b2.id, doctor2.id]]) {
      visits.push((await prisma.visit.create({ data: { branchId, patientId: patient.id, doctorId, visitDate: date } })).id);
    }

    await t.test("unauthenticated, unauthorized, cross-branch and invalid visit requests fail", async () => {
      assert.equal((await readPlans(request(`/api/treatment-plans?visitId=${visits[0]}`, "GET"))).status, 401);
      assert.equal((await postPlan(request("/api/treatment-plans", "POST", { visitId: visits[0] }))).status, 401);
      assert.equal((await readPlans(request(`/api/treatment-plans?visitId=${visits[0]}`, "GET", undefined, reception))).status, 403);
      assert.equal((await postPlan(request("/api/treatment-plans", "POST", { visitId: visits[0] }, reception))).status, 403);
      assert.equal((await readPlans(request(`/api/treatment-plans?visitId=${visits[0]}`, "GET", undefined, otherBranch))).status, 403);
      assert.equal((await postPlan(request("/api/treatment-plans", "POST", { visitId: visits[0] }, otherBranch))).status, 403);
      assert.equal((await postPlan(request("/api/treatment-plans", "POST", { visitId: randomUUID() }, clinical))).status, 404);
      assert.equal((await postPlan(request("/api/treatment-plans", "POST", { visitId: visits[0], patientId: otherPatient.id }, clinical))).status, 400);
      assert.equal((await postPlan(request("/api/treatment-plans", "POST", { visitId: visits[0], authorId: users[1] }, clinical))).status, 400);
      assert.equal(await prisma.treatmentPlan.count({ where: { visitId: visits[0] } }), 0);
    });

    let planId = "", itemId = "";
    await t.test("plan and multiple procedures persist with server-derived ownership and price", async () => {
      const created = await postPlan(request("/api/treatment-plans", "POST", { visitId: visits[0] }, clinical));
      assert.equal(created.status, 201, await created.clone().text());
      const plan = (await created.json() as { plan: { id: string; authorId: string; branchId: string; patientId: string; doctorId: string; status: string } }).plan;
      planId = plan.id; plans.push(plan.id);
      assert.equal(plan.authorId, users[0]); assert.equal(plan.branchId, b1.id);
      assert.equal(plan.patientId, patient.id); assert.equal(plan.doctorId, doctor1.id);
      assert.equal(plan.status, "PROPOSED");
      for (const toothNumber of ["16", "26"]) {
        const response = await postItem(request(`/api/treatment-plans/${planId}/items`, "POST", { serviceId: service.id, toothNumber }, clinical), params(planId));
        assert.equal(response.status, 201, await response.clone().text());
      }
      const saved = await prisma.treatmentPlan.findUniqueOrThrow({ where: { id: planId }, include: { items: true } });
      assert.equal(saved.items.length, 2);
      items.push(...saved.items.map((item) => item.id)); itemId = saved.items[0].id;
      assert.equal(saved.visitId, visits[0]); assert.equal(saved.authorId, users[0]);
      const standard = await prisma.branchPrice.findUniqueOrThrow({ where: { branchId_serviceId: { branchId: b1.id, serviceId: service.id } } });
      assert.ok(saved.items.every((item) => item.estimatedCostPaisa === standard.amountPaisa && item.authorId === users[0] && item.serviceId === service.id));
      assert.equal(await prisma.auditEvent.count({ where: { actorId: users[0], action: "treatment_plan.created", subjectId: planId } }), 1);
      assert.equal(await prisma.auditEvent.count({ where: { actorId: users[0], action: "treatment_item.created", subjectId: { in: items } } }), 2);
      const read = await readPlans(request(`/api/treatment-plans?visitId=${visits[0]}`, "GET", undefined, clinical));
      assert.equal(read.status, 200);
      const listed = await read.json() as { plans: { items: unknown[] }[]; services: { id: string }[] };
      assert.equal(listed.plans[0].items.length, 2);
      assert.ok(listed.services.some((item) => item.id === service.id));
    });

    await t.test("procedure and plan ownership and transition rules", async () => {
      const itemPath = `/api/treatment-items/${itemId}`;
      const planPath = `/api/treatment-plans/${planId}`;
      assert.equal((await postItem(request(`${planPath}/items`, "POST", { serviceId: service.id, authorId: users[1] }, clinical), params(planId))).status, 400);
      assert.equal((await postItem(request(`${planPath}/items`, "POST", { serviceId: randomUUID() }, clinical), params(planId))).status, 409);
      assert.equal((await postItem(request(`${planPath}/items`, "POST", { serviceId: service.id }, otherBranch), params(planId))).status, 403);
      assert.equal((await patchItem(request(itemPath, "PATCH", { status: "ACCEPTED" }, otherBranch), params(itemId))).status, 403);
      assert.equal((await patchPlan(request(planPath, "PATCH", { status: "COMPLETED" }, clinical), params(planId))).status, 409);
      assert.equal((await patchItem(request(itemPath, "PATCH", { status: "COMPLETED" }, clinical), params(itemId))).status, 409);
      assert.equal((await patchPlan(request(planPath, "PATCH", { status: "BAD" }, clinical), params(planId))).status, 400);
      assert.equal((await patchPlan(request(planPath, "PATCH", { status: "ACCEPTED" }, clinical), params(planId))).status, 200);
      assert.equal((await patchItem(request(itemPath, "PATCH", { status: "ACCEPTED" }, clinical), params(itemId))).status, 200);
      assert.equal((await patchItem(request(itemPath, "PATCH", { status: "COMPLETED" }, clinical), params(itemId))).status, 200);
      assert.equal((await patchItem(request(itemPath, "PATCH", { status: "COMPLETED" }, clinical), params(itemId))).status, 409);
      assert.equal((await patchPlan(request(planPath, "PATCH", { status: "COMPLETED" }, clinical), params(planId))).status, 409);
      const secondItem = items.find((id) => id !== itemId)!;
      assert.equal((await patchItem(request(`/api/treatment-items/${secondItem}`, "PATCH", { status: "ACCEPTED" }, clinical), params(secondItem))).status, 200);
      assert.equal((await patchItem(request(`/api/treatment-items/${secondItem}`, "PATCH", { status: "COMPLETED" }, clinical), params(secondItem))).status, 200);
      assert.equal((await patchPlan(request(planPath, "PATCH", { status: "COMPLETED" }, clinical), params(planId))).status, 200);
      assert.equal((await patchPlan(request(planPath, "PATCH", { status: "DEFERRED" }, clinical), params(planId))).status, 409);
      const refreshed = await readPlans(request(`/api/treatment-plans?visitId=${visits[0]}`, "GET", undefined, clinical));
      assert.equal((await refreshed.json() as { plans: { status: string; items: { status: string }[] }[] }).plans[0].status, "COMPLETED");
      assert.equal(await prisma.auditEvent.count({ where: { actorId: users[0], action: "treatment_plan.status_changed", subjectId: planId } }), 2);
      assert.equal(await prisma.auditEvent.count({ where: { actorId: users[0], action: "treatment_item.status_changed", subjectId: { in: items } } }), 4);
    });

    await t.test("history and composite database ownership stay in branch", async () => {
      const previous = await postPlan(request("/api/treatment-plans", "POST", { visitId: visits[1] }, clinical));
      assert.equal(previous.status, 201);
      plans.push((await previous.json() as { plan: { id: string } }).plan.id);
      const read = await readPlans(request(`/api/treatment-plans?visitId=${visits[1]}`, "GET", undefined, clinical));
      const body = await read.json() as { history: { id: string }[] };
      assert.ok(body.history.some((plan) => plan.id === planId));
      const cross = await readPlans(request(`/api/treatment-plans?visitId=${visits[2]}`, "GET", undefined, otherBranch));
      assert.deepEqual((await cross.json() as { history: unknown[] }).history, []);
      await assert.rejects(prisma.treatmentPlan.create({ data: {
        visitId: visits[0], branchId: b1.id, patientId: otherPatient.id,
        doctorId: doctor1.id, authorId: users[0],
      } }), (error: unknown) => typeof error === "object" && error !== null && "code" in error && error.code === "P2003");
    });
  } finally {
    await prisma.auditEvent.deleteMany({ where: { OR: [{ subjectId: { in: [...plans, ...items] } }, { actorId: { in: users } }] } });
    await prisma.treatmentItem.deleteMany({ where: { planId: { in: plans } } });
    await prisma.treatmentPlan.deleteMany({ where: { id: { in: plans } } });
    await prisma.visit.deleteMany({ where: { id: { in: visits } } });
    await prisma.session.deleteMany({ where: { userId: { in: users } } });
    await prisma.account.deleteMany({ where: { userId: { in: users } } });
    await prisma.user.deleteMany({ where: { id: { in: users } } });
  }
});
