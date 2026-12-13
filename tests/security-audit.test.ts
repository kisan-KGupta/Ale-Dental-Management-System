import assert from "node:assert/strict";
import { test } from "node:test";
import { csvCell } from "../src/lib/csv";
import { isCardImage } from "../src/lib/card-image";
import { boundedBody, BodyLimitError } from "../src/server/http/bounded-body";
import { saveUploadedPhoto } from "../src/server/clinical/card-photos-store";
import { checkNoticeScope } from "../src/server/notices/notice-store";
import type { AccessContext } from "../src/data/contracts/access";
import { proxy } from "../src/proxy";

test("API writes enforce browser origin before route handling", () => {
  const url = new URL("/api/import", process.env.BETTER_AUTH_URL || "http://localhost");
  const local = new Request(url, { method: "POST", headers: { origin: url.origin } });
  assert.equal(proxy(local).status, 200);
  const foreign = new Request(url, { method: "POST", headers: { origin: "https://other.invalid" } });
  assert.equal(proxy(foreign).status, 403);
  const crossSite = new Request(url, { method: "PATCH", headers: { "sec-fetch-site": "cross-site" } });
  assert.equal(proxy(crossSite).status, 403);

  const publicUrl = new URL("/api/public/appointment-requests", process.env.BETTER_AUTH_URL || "http://localhost");
  const embedPost = new Request(publicUrl, {
    method: "POST",
    headers: { origin: publicUrl.origin, "sec-fetch-site": "cross-site" },
  });
  assert.equal(proxy(embedPost).status, 200);
  const foreignEmbedPost = new Request(publicUrl, {
    method: "POST",
    headers: { origin: "https://other.invalid", "sec-fetch-site": "cross-site" },
  });
  assert.equal(proxy(foreignEmbedPost).status, 403);
});

const staff: AccessContext = {
  userId: "synthetic-staff", roleCode: "BRANCH_ADMIN", branchId: "branch-a",
  isCentral: false, permissions: new Set(["settings.manage"]),
};

test("branch notice editors can change only their branch's notices", () => {
  checkNoticeScope(staff, { scope: "BRANCH", branchId: "branch-a" });
  assert.throws(() => checkNoticeScope(staff, { scope: "GLOBAL" }));
  assert.throws(() => checkNoticeScope(staff, { scope: "BRANCH", branchId: "branch-b" }));
  checkNoticeScope({ ...staff, isCentral: true }, { scope: "GLOBAL" });
});

test("CSV quotes literal text and preserves numeric values", () => {
  assert.equal(csvCell('Clinic, "A"'), '"Clinic, ""A"""');
  assert.equal(csvCell(" =2+2"), '"\' =2+2"');
  assert.equal(csvCell("+9770000000000"), '"\'+9770000000000"');
  assert.equal(csvCell(-10), '"-10"');
});

test("request limits apply to declared and actual byte lengths", async () => {
  const body = (value: string, headers?: HeadersInit) =>
    new Request("http://localhost/", { method: "POST", body: value, headers });
  assert.equal(await (await boundedBody(body("abcd"), 4)).text(), "abcd");
  await assert.rejects(boundedBody(body("abcde"), 4), BodyLimitError);
  await assert.rejects(boundedBody(body("a", { "content-length": "20" }), 4), BodyLimitError);
});

test("card photos require a matching raster signature and a registered session", () => {
  assert.equal(isCardImage("data:image/jpeg;base64,/9j/AA=="), true);
  assert.equal(isCardImage("data:image/png;base64,/9j/AA=="), false);
  assert.equal(isCardImage("https://example.invalid/photo.jpg"), false);
  assert.equal(saveUploadedPhoto("unregistered", "test"), null);
});

test("patient detail reads constrain all clinical and billing queries to permitted registrations", async (t) => {
  const calls: string[] = [];
  const delegates = Object.fromEntries(["appointment", "visit", "treatmentPlan", "prescription", "invoice", "labOrder"].map((name) => [
    name, { findMany: async ({ where }: { where: unknown }) => {
      assert.deepEqual(where, { patientId: "patient-a", branchId: { in: ["branch-a"] } });
      calls.push(name);
      return [];
    } },
  ]));
  const auditActions: string[] = [];
  const stub = {
    auditEvent: { create: async ({ data }: { data: { action: string } }) => { auditActions.push(data.action); } },
    ...delegates,
    patient: { findFirst: async () => ({ id: "patient-a", registrations: [{ branchId: "branch-a" }] }),
      findUnique: async () => ({ id: "patient-a" }),
      updateMany: async ({ where }: { where: unknown }) => {
        assert.deepEqual(where, { id: "patient-a", registrations: { some: { branchId: "branch-a" } } });
        return { count: 0 };
      },
      findMany: async (query: { select: { registrations: { where: unknown } } }) => {
        assert.deepEqual(query.select.registrations.where, { branchId: "branch-a", branch: { active: true } });
        return [];
      },
    },
    branch: { findUnique: async () => ({ id: "branch-a", active: true, name: "Synthetic A" }) },
    user: { findUnique: async () => ({
      active: true, branch: { active: true }, branchId: "branch-a",
      role: { active: true, scope: "BRANCH", code: "BRANCH_ADMIN", permissions: ["patients.read", "patients.write"].map(code => ({ permission: { code } })) },
    }) },
  };
  // This test file runs in its own Node test process. No database connection is opened.
  Object.assign(globalThis, { prisma: stub });
  const { patientFullProfile } = await import("../src/server/patients/summary");
  const permissions = new Set(["patients.read", "appointments.read", "clinical.read", "billing.read", "lab.read"]);
  await patientFullProfile({ ...staff, permissions }, "patient-a");
  assert.equal(new Set(calls).size, 6);
  calls.length = 0;
  await patientFullProfile({ ...staff, permissions: new Set(["patients.read"]) }, "patient-a");
  assert.deepEqual(calls, []);
  await t.test("bulk transfers enforce branch filters on reads and writes", async () => {
    const { auth } = await import("../src/server/auth/auth");
    let verifiedFactor = false;
    t.mock.method(auth.api, "getSession", async () => ({
      session: { verifiedFactor }, user: { id: staff.userId, twoFactorEnabled: true },
    }));
    const { GET } = await import("../src/app/api/export/route");
    const blocked = await GET(new Request("http://localhost/api/export?entity=patients"));
    assert.equal(blocked.status, 401);
    verifiedFactor = true;
    const exported = await GET(new Request("http://localhost/api/export?entity=patients"));
    assert.equal(exported.status, 200);
    assert.match(exported.headers.get("cache-control") ?? "", /no-store/);

    const body = new FormData();
    body.set("file", new File(['[{"name":"Synthetic","patientNumber":"patient-a"}]'], "patients.json"));
    body.set("conflictMode", "update");
    const { POST } = await import("../src/app/api/import/route");
    const imported = await POST(new Request("http://localhost/api/import", { method: "POST", body }));
    assert.equal(imported.status, 200);
    assert.deepEqual(auditActions, ["data.exported", "data.import_started", "data.import_completed"]);
    assert.deepEqual(await imported.json(), { success: true, imported: 0, skipped: 1, total: 1, branchName: "Synthetic A" });
  });
});
