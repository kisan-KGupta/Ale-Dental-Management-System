import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { hashPassword } from "better-auth/crypto";
import { auth } from "../../src/server/auth/auth";
import { prisma } from "../../src/server/db/prisma";
import { GET as getTests, POST as postTest } from "../../src/app/api/test-requests/route";
import { PATCH as patchTest } from "../../src/app/api/test-requests/[id]/route";
import { POST as postResult } from "../../src/app/api/test-requests/[id]/result/route";
import { GET as getDocuments, POST as postDocument } from "../../src/app/api/clinical-documents/route";
import { GET as getHistory } from "../../src/app/api/clinical-history/route";

const baseURL = process.env.BETTER_AUTH_URL;
if (!baseURL) throw new Error("BETTER_AUTH_URL is required.");
const password = "SyntheticDiagnostic!123456789";
const params = (id: string) => ({ params: Promise.resolve({ id }) });
function request(path: string, method: string, body?: object, cookie?: Headers) {
  return new Request(`${baseURL}${path}`, { method, headers: { ...Object.fromEntries(cookie ?? new Headers()), ...(body ? { "content-type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
}
async function signIn(email: string) {
  const response = await auth.handler(new Request(`${baseURL}/api/auth/sign-in/email`, { method: "POST", headers: { "content-type": "application/json", origin: baseURL! }, body: JSON.stringify({ email, password }) }));
  assert.equal(response.status, 200, await response.clone().text());
  return new Headers({ cookie: response.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ") });
}

test("diagnostic records and unified history enforce visit, patient and branch ownership", async (t) => {
  const [b1, b2, patient, otherPatient, dentistRole, receptionistRole] = await Promise.all([
    prisma.branch.findUniqueOrThrow({ where: { code: "B1" } }), prisma.branch.findUniqueOrThrow({ where: { code: "B2" } }),
    prisma.patient.findUniqueOrThrow({ where: { patientNumber: "SYN-0001" } }), prisma.patient.findUniqueOrThrow({ where: { patientNumber: "SYN-0002" } }),
    prisma.role.findUniqueOrThrow({ where: { code: "DENTIST" } }), prisma.role.findUniqueOrThrow({ where: { code: "RECEPTIONIST" } }),
  ]);
  const users: string[] = [], staff: string[] = [], visits: string[] = [], testIds: string[] = [], resultIds: string[] = [], documentIds: string[] = [];
  try {
    for (const [branchId, roleId, isDentist] of [[b1.id, dentistRole.id, true], [b2.id, dentistRole.id, true], [b1.id, receptionistRole.id, false]] as const) {
      const id = randomUUID(); users.push(id);
      await prisma.user.create({ data: { id, name: "Synthetic diagnostic staff", email: `${id}@example.invalid`, branchId, roleId, accounts: { create: { id: randomUUID(), providerId: "credential", accountId: id, password: await hashPassword(password) } } } });
      if (isDentist) staff.push((await prisma.staffProfile.create({ data: { userId: id, branchId, designation: "Dentist" } })).id);
    }
    const clinical = await signIn(`${users[0]}@example.invalid`), otherBranch = await signIn(`${users[1]}@example.invalid`), reception = await signIn(`${users[2]}@example.invalid`);
    for (const [branchId, doctorId] of [[b1.id, staff[0]], [b1.id, staff[0]], [b2.id, staff[1]]]) visits.push((await prisma.visit.create({ data: { branchId, patientId: patient.id, doctorId, visitDate: new Date("2036-10-14T00:00:00Z") } })).id);
    const query = (id: string) => `?visitId=${id}`;
    const input = { visitId: visits[0], name: "Synthetic X-ray", instructions: "Synthetic clinical instructions" };

    await t.test("authentication, permission, branch and input boundaries", async () => {
      assert.equal((await getTests(request(`/api/test-requests${query(visits[0])}`, "GET"))).status, 401);
      assert.equal((await postTest(request("/api/test-requests", "POST", input))).status, 401);
      assert.equal((await getHistory(request(`/api/clinical-history${query(visits[0])}`, "GET"))).status, 401);
      assert.equal((await postTest(request("/api/test-requests", "POST", input, reception))).status, 403);
      assert.equal((await postDocument(request("/api/clinical-documents", "POST", { visitId: visits[0], name: "Synthetic report", type: "report" }, reception))).status, 403);
      for (const read of [getTests, getDocuments, getHistory]) assert.equal((await read(request(`/api/unused${query(visits[0])}`, "GET", undefined, otherBranch))).status, 403);
      assert.equal((await postTest(request("/api/test-requests", "POST", input, otherBranch))).status, 403);
      assert.equal((await postTest(request("/api/test-requests", "POST", { ...input, visitId: randomUUID() }, clinical))).status, 404);
      assert.equal((await postTest(request("/api/test-requests", "POST", { ...input, patientId: otherPatient.id }, clinical))).status, 400);
      assert.equal((await postTest(request("/api/test-requests", "POST", { ...input, authorId: users[1] }, clinical))).status, 400);
    });

    await t.test("request and result persist with guarded status and audit", async () => {
      const response = await postTest(request("/api/test-requests", "POST", input, clinical));
      assert.equal(response.status, 201, await response.clone().text());
      const saved = (await response.json() as { request: { id: string; authorId: string; doctorId: string; branchId: string; patientId: string } }).request;
      testIds.push(saved.id);
      assert.equal(saved.authorId, users[0]); assert.equal(saved.doctorId, staff[0]); assert.equal(saved.patientId, patient.id); assert.equal(saved.branchId, b1.id);
      assert.equal((await patchTest(request("/api/test-requests", "PATCH", { status: "RESULT_PENDING" }, otherBranch), params(saved.id))).status, 403);
      assert.equal((await patchTest(request("/api/test-requests", "PATCH", { status: "REVIEWED" }, clinical), params(saved.id))).status, 400);
      assert.equal((await patchTest(request("/api/test-requests", "PATCH", { status: "RESULT_PENDING" }, clinical), params(saved.id))).status, 200);
      assert.equal((await postResult(request("/api/test-requests/result", "POST", { summary: "Synthetic result" }, otherBranch), params(saved.id))).status, 403);
      assert.equal((await postResult(request("/api/test-requests/result", "POST", { summary: "Synthetic result", patientId: otherPatient.id }, clinical), params(saved.id))).status, 400);
      assert.equal((await postResult(request("/api/test-requests/result", "POST", { summary: "Synthetic result" }, clinical), params(randomUUID()))).status, 404);
      const resultResponse = await postResult(request("/api/test-requests/result", "POST", { summary: "Synthetic result" }, clinical), params(saved.id));
      assert.equal(resultResponse.status, 201, await resultResponse.clone().text());
      const stored = await prisma.testRequest.findUniqueOrThrow({ where: { id: saved.id }, include: { result: true } });
      assert.equal(stored.status, "REVIEWED"); assert.equal(stored.result?.summary, "Synthetic result"); assert.equal(stored.result?.authorId, users[0]);
      resultIds.push(stored.result!.id);
      assert.equal((await postResult(request("/api/test-requests/result", "POST", { summary: "Duplicate" }, clinical), params(saved.id))).status, 409);
      assert.equal((await patchTest(request("/api/test-requests", "PATCH", { status: "CANCELLED" }, clinical), params(saved.id))).status, 409);
      assert.equal(await prisma.auditEvent.count({ where: { action: "test_request.created", subjectId: saved.id } }), 1);
      assert.equal(await prisma.auditEvent.count({ where: { action: "test_result.recorded", subjectId: stored.result!.id } }), 1);
      assert.equal((await postResult(request("/api/test-requests/result", "POST", { summary: "Wrong request" }, clinical), params(randomUUID()))).status, 404);
      await assert.rejects(prisma.testRequest.create({ data: { visitId: visits[0], branchId: b1.id, patientId: otherPatient.id, doctorId: staff[0], authorId: users[0], name: "Invalid synthetic" } }), (error: unknown) => typeof error === "object" && error !== null && "code" in error && error.code === "P2003");
      const cancelled = await postTest(request("/api/test-requests", "POST", { visitId: visits[0], name: "Synthetic cancelled test" }, clinical));
      assert.equal(cancelled.status, 201);
      const cancelledId = (await cancelled.json() as { request: { id: string } }).request.id;
      testIds.push(cancelledId);
      assert.equal((await patchTest(request("/api/test-requests", "PATCH", { status: "CANCELLED" }, clinical), params(cancelledId))).status, 200);
      assert.equal((await postResult(request("/api/test-requests/result", "POST", { summary: "Late result" }, clinical), params(cancelledId))).status, 409);
    });

    await t.test("document metadata has no client file key and history is branch-scoped", async () => {
      const input = { visitId: visits[0], name: "Synthetic report", type: "imaging", notes: "Synthetic metadata" };
      assert.equal((await postDocument(request("/api/clinical-documents", "POST", { ...input, storageKey: "public/fake" }, clinical))).status, 400);
      assert.equal((await postDocument(request("/api/clinical-documents", "POST", { ...input, authorId: users[1] }, clinical))).status, 400);
      assert.equal((await postDocument(request("/api/clinical-documents", "POST", { ...input, patientId: otherPatient.id }, clinical))).status, 400);
      assert.equal((await postDocument(request("/api/clinical-documents", "POST", { ...input, visitId: visits[2] }, clinical))).status, 403);
      const response = await postDocument(request("/api/clinical-documents", "POST", input, clinical));
      assert.equal(response.status, 201, await response.clone().text());
      const stored = (await response.json() as { document: { id: string; authorId: string; storageKey: string | null; branchId: string; patientId: string }; storageConfigured: boolean });
      documentIds.push(stored.document.id);
      assert.equal(stored.document.authorId, users[0]); assert.equal(stored.document.storageKey, null); assert.equal(stored.storageConfigured, false);
      assert.equal(stored.document.branchId, b1.id); assert.equal(stored.document.patientId, patient.id);
      await assert.rejects(prisma.document.create({ data: { visitId: visits[0], branchId: b1.id, patientId: otherPatient.id, authorId: users[0], name: "Invalid synthetic", type: "report" } }), (error: unknown) => typeof error === "object" && error !== null && "code" in error && error.code === "P2003");
      assert.equal(await prisma.auditEvent.count({ where: { action: "clinical_document.registered", subjectId: stored.document.id } }), 1);
      const history = await (await getHistory(request(`/api/clinical-history${query(visits[0])}`, "GET", undefined, clinical))).json() as { visits: unknown[]; tests: unknown[]; documents: unknown[] };
      assert.ok(history.visits.length >= 2); assert.equal(history.tests.length, 2); assert.equal(history.documents.length, 1);
      const second = await (await getHistory(request(`/api/clinical-history${query(visits[1])}`, "GET", undefined, clinical))).json() as { tests: unknown[]; documents: unknown[] };
      assert.equal(second.tests.length, 2); assert.equal(second.documents.length, 1);
      const other = await (await getHistory(request(`/api/clinical-history${query(visits[2])}`, "GET", undefined, otherBranch))).json() as { tests: unknown[]; documents: unknown[] };
      assert.equal(other.tests.length, 0); assert.equal(other.documents.length, 0);
    });
  } finally {
    await prisma.auditEvent.deleteMany({ where: { OR: [{ subjectId: { in: [...testIds, ...resultIds, ...documentIds] } }, { actorId: { in: users } }] } });
    await prisma.testResult.deleteMany({ where: { id: { in: resultIds } } });
    await prisma.testRequest.deleteMany({ where: { id: { in: testIds } } });
    await prisma.document.deleteMany({ where: { id: { in: documentIds } } });
    await prisma.visit.deleteMany({ where: { id: { in: visits } } });
    await prisma.session.deleteMany({ where: { userId: { in: users } } });
    await prisma.account.deleteMany({ where: { userId: { in: users } } });
    await prisma.staffProfile.deleteMany({ where: { id: { in: staff } } });
    await prisma.user.deleteMany({ where: { id: { in: users } } });
  }
});
