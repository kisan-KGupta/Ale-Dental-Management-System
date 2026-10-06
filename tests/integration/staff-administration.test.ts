import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { hashPassword } from "better-auth/crypto";
import { auth } from "../../src/server/auth/auth";
import { requireAccess } from "../../src/server/access/access";
import { prisma } from "../../src/server/db/prisma";
import { GET as listRoute, POST as createRoute } from "../../src/app/api/staff/route";
import { GET as detailRoute, PATCH as updateRoute } from "../../src/app/api/staff/[id]/route";

const baseURL: string = process.env.BETTER_AUTH_URL ?? "";
if (!baseURL) throw new Error("BETTER_AUTH_URL is required.");

async function signIn(email: string, password: string) {
  const response = await auth.handler(new Request(`${baseURL}/api/auth/sign-in/email`, {
    method: "POST", headers: { "content-type": "application/json", origin: baseURL },
    body: JSON.stringify({ email, password }),
  }));
  const cookie = response.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
  return { response, headers: new Headers({ cookie }) };
}
function request(path: string, headers = new Headers(), method = "GET", body?: object) {
  return new Request(`${baseURL}${path}`, { method, headers: { ...Object.fromEntries(headers), ...(body ? { "content-type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
}
const params = (id: string) => ({ params: Promise.resolve({ id }) });

test("staff administration persists changes, enforces scope, and revokes disabled sessions", async () => {
  const [centralRole, branchRole, receptionistRole, dentistRole, first, second] = await Promise.all([
    prisma.role.findUniqueOrThrow({ where: { code: "SUPER_ADMIN" } }),
    prisma.role.findUniqueOrThrow({ where: { code: "BRANCH_ADMIN" } }),
    prisma.role.findUniqueOrThrow({ where: { code: "RECEPTIONIST" } }),
    prisma.role.findUniqueOrThrow({ where: { code: "DENTIST" } }),
    prisma.branch.findUniqueOrThrow({ where: { code: "B1" } }),
    prisma.branch.findUniqueOrThrow({ where: { code: "B2" } }),
  ]);
  const adminId = randomUUID(), managerId = randomUUID(), email = `${randomUUID()}@example.invalid`;
  const password = "SyntheticStaff!123456789";
  let staffId = "", appointmentId = "";
  try {
    for (const [id, roleId, branchId] of [[adminId, centralRole.id, null], [managerId, branchRole.id, first.id]] as const) {
      await prisma.user.create({ data: { id, name: "Synthetic administrator", email: `${id}@example.invalid`, roleId, branchId,
        accounts: { create: { id: randomUUID(), providerId: "credential", accountId: id, password: await hashPassword(password) } } } });
    }
    const admin = await signIn(`${adminId}@example.invalid`, password);
    const manager = await signIn(`${managerId}@example.invalid`, password);
    assert.equal(admin.response.status, 200);
    assert.equal(manager.response.status, 200);
    assert.equal((await listRoute(request("/api/staff"))).status, 401);
    const spoof = await createRoute(request("/api/staff", admin.headers, "POST", { name: "Synthetic staff", email, roleCode: receptionistRole.code, branchId: first.id, permissions: ["settings.manage"] }));
    assert.equal(spoof.status, 400);
    const created = await createRoute(request("/api/staff", admin.headers, "POST", { name: "Synthetic staff", email, roleCode: receptionistRole.code, branchId: first.id }));
    assert.equal(created.status, 201, await created.clone().text());
    staffId = ((await created.json()) as { staff: { id: string } }).staff.id;
    const duplicate = await createRoute(request("/api/staff", admin.headers, "POST", { name: "Synthetic staff", email, roleCode: receptionistRole.code, branchId: first.id }));
    assert.equal(duplicate.status, 409);
    const row = await prisma.user.findUniqueOrThrow({ where: { id: staffId } });
    const input = (overrides: object = {}) => ({ name: "Synthetic updated staff", roleCode: receptionistRole.code, branchId: first.id, active: true, expectedUpdatedAt: row.updatedAt.toISOString(), profile: { designation: "Receptionist", specialty: "", licenseNumber: "" }, ...overrides });
    const branchList = await listRoute(request("/api/staff", manager.headers));
    assert.equal(branchList.status, 200);
    assert.ok(((await branchList.json()) as { staff: { id: string }[] }).staff.some((item) => item.id === staffId));
    const detail = await detailRoute(request(`/api/staff/${staffId}`, manager.headers), params(staffId));
    assert.equal(detail.status, 200);
    assert.equal((await detail.json()).staff.email, email);
    const self = await updateRoute(request(`/api/staff/${adminId}`, admin.headers, "PATCH", { name: "Synthetic administrator", roleCode: receptionistRole.code, branchId: first.id, active: true, expectedUpdatedAt: (await prisma.user.findUniqueOrThrow({ where: { id: adminId } })).updatedAt.toISOString(), profile: { designation: "Receptionist" } }), params(adminId));
    assert.equal(self.status, 403);
    const escalation = await updateRoute(request(`/api/staff/${staffId}`, manager.headers, "PATCH", input({ roleCode: centralRole.code, branchId: null, profile: undefined })), params(staffId));
    assert.equal(escalation.status, 403);
    const spoofUpdate = await updateRoute(request(`/api/staff/${staffId}`, admin.headers, "PATCH", input({ permissions: ["settings.manage"] })), params(staffId));
    assert.equal(spoofUpdate.status, 400);
    const changed = await updateRoute(request(`/api/staff/${staffId}`, admin.headers, "PATCH", input()), params(staffId));
    assert.equal(changed.status, 200, await changed.clone().text());
    let current = (await changed.json()).staff as { updatedAt: string; branchId: string; profile: { designation: string } };
    assert.equal(current.profile.designation, "Receptionist");
    const stale = await updateRoute(request(`/api/staff/${staffId}`, admin.headers, "PATCH", input()), params(staffId));
    assert.equal(stale.status, 409);
    const transferred = await updateRoute(request(`/api/staff/${staffId}`, admin.headers, "PATCH", input({ branchId: second.id, expectedUpdatedAt: current.updatedAt })), params(staffId));
    assert.equal(transferred.status, 200, await transferred.clone().text());
    current = (await transferred.json()).staff;
    assert.equal(current.branchId, second.id);
    assert.equal((await detailRoute(request(`/api/staff/${staffId}`, manager.headers), params(staffId))).status, 403);
    await prisma.account.create({ data: { id: randomUUID(), userId: staffId, providerId: "credential", accountId: staffId, password: await hashPassword(password) } });
    const staff = await signIn(email, password);
    assert.equal(staff.response.status, 200);
    assert.equal((await requireAccess(staff.headers, "patients.read")).branchId, second.id);
    const disabled = await updateRoute(request(`/api/staff/${staffId}`, admin.headers, "PATCH", input({ branchId: second.id, active: false, expectedUpdatedAt: current.updatedAt })), params(staffId));
    assert.equal(disabled.status, 200, await disabled.clone().text());
    current = (await disabled.json()).staff;
    assert.equal(await prisma.session.count({ where: { userId: staffId } }), 0);
    assert.equal((await listRoute(request("/api/staff", staff.headers))).status, 401);
    assert.notEqual((await signIn(email, password)).response.status, 200);
    const reactivated = await updateRoute(request(`/api/staff/${staffId}`, admin.headers, "PATCH", input({ branchId: second.id, active: true, expectedUpdatedAt: current.updatedAt })), params(staffId));
    assert.equal(reactivated.status, 200, await reactivated.clone().text());
    assert.equal((await signIn(email, password)).response.status, 200);
    const events = await prisma.auditEvent.findMany({ where: { subject: "user", subjectId: staffId } });
    assert.ok(events.some((event) => event.action === "staff.branch_changed"));
    assert.ok(events.some((event) => event.action === "staff.deactivated"));
    assert.ok(events.some((event) => event.action === "staff.activated"));
    const doctor = await updateRoute(request(`/api/staff/${staffId}`, admin.headers, "PATCH", input({ branchId: second.id, roleCode: dentistRole.code, expectedUpdatedAt: (await prisma.user.findUniqueOrThrow({ where: { id: staffId } })).updatedAt.toISOString() })), params(staffId));
    assert.equal(doctor.status, 200, await doctor.clone().text());
    const patient = await prisma.patient.findUniqueOrThrow({ where: { patientNumber: "SYN-0001" } });
    const profile = await prisma.staffProfile.findUniqueOrThrow({ where: { userId: staffId } });
    const appointment = await prisma.appointment.create({ data: { branchId: second.id, patientId: patient.id, doctorId: profile.id,
      date: new Date("2030-01-10T00:00:00.000Z"), startTime: new Date("1970-01-01T10:00:00.000Z"), endTime: new Date("1970-01-01T10:30:00.000Z") } });
    appointmentId = appointment.id;
    const blockedTransfer = await updateRoute(request(`/api/staff/${staffId}`, admin.headers, "PATCH", input({ branchId: first.id, roleCode: dentistRole.code, expectedUpdatedAt: (await prisma.user.findUniqueOrThrow({ where: { id: staffId } })).updatedAt.toISOString() })), params(staffId));
    assert.equal(blockedTransfer.status, 409);
    assert.equal((await prisma.appointment.findUniqueOrThrow({ where: { id: appointmentId } })).branchId, second.id);
    assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: staffId } })).branchId, second.id);
  } finally {
    const ids = [adminId, managerId, ...(staffId ? [staffId] : [])];
    if (appointmentId) await prisma.appointment.delete({ where: { id: appointmentId } });
    await prisma.auditEvent.deleteMany({ where: { OR: [{ actorId: { in: ids } }, { subjectId: { in: ids } }] } });
    await prisma.session.deleteMany({ where: { userId: { in: ids } } });
    await prisma.staffSetupToken.deleteMany({ where: { userId: { in: ids } } });
    await prisma.account.deleteMany({ where: { userId: { in: ids } } });
    await prisma.staffProfile.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  }
});
