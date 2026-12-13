import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { prisma } from "../../src/server/db/prisma";
import { createStaff, reissueStaffSetup, setStaffPassword } from "../../src/server/auth/staff-setup";
import { requireAccess, type AccessContext } from "../../src/server/access/access";
import { auth } from "../../src/server/auth/auth";
import { POST as savePortfolio } from "../../src/app/api/operations/portfolio/route";

test("portfolio invitations bind one clinic, reuse the dentist and reject concurrent claims", async () => {
  const [first, second] = await prisma.branch.findMany({ where: { active: true }, take: 2 });
  const owner = randomUUID();
  const doctorId = randomUUID();
  const name = "Synthetic doctor " + doctorId;
  const userId = randomUUID();
  const access: AccessContext = {
    userId: owner, roleCode: "SUPER_ADMIN", branchId: null, isCentral: true, permissions: new Set(["staff.manage"]),
  };
  const input = { name, email: randomUUID() + "@example.invalid", roleCode: "DENTIST", branchId: first.id, doctorId };
  const token = (path: string) => new URL(path, "https://example.invalid").searchParams.get("token")!;
  try {
    await prisma.user.create({ data: { id: owner, name: "Test owner", email: owner + "@example.invalid", role: { connect: { code: "SUPER_ADMIN" } } } });
    const placeholder = await prisma.user.create({
      data: {
        id: userId, name, branchId: first.id, phone: "test", email: userId + "@aledental.invalid",
        roleId: (await prisma.role.findUniqueOrThrow({ where: { code: "DENTIST" } })).id,
      },
    });
    const profile = await prisma.staffProfile.create({ data: { userId: placeholder.id, designation: "Dentist", branchId: first.id } });
    await prisma.doctorDirectory.create({ data: {
      id: doctorId, fullName: name, staffProfileId: profile.id, branches: { create: { branchId: first.id } },
    } });
    await assert.rejects(createStaff({ ...access, isCentral: false, roleCode: "BRANCH_ADMIN", branchId: first.id }, input), /owner/);
    await assert.rejects(createStaff(access, { ...input, doctorId: randomUUID() }), /profile changed/);
    await assert.rejects(createStaff(access, { ...input, name: "Other doctor" }), /profile changed/);
    await assert.rejects(createStaff(access, { ...input, branchId: second.id }), /assigned clinic/);
    const attempts = await Promise.allSettled([
      createStaff(access, input), createStaff(access, { ...input, email: randomUUID() + "@example.invalid" }),
    ]);
    assert.equal(attempts.filter(result => result.status === "fulfilled").length, 1);
    const result = attempts.find(result => result.status === "fulfilled")!;
    assert.equal(result.value.staff.id, userId);
    const persisted = await prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { staffProfile: true } });
    assert.equal(persisted.phone, "test");
    assert.equal(persisted.staffProfile?.id, profile.id);
    assert.equal(persisted.branchId, first.id);
    const renewal = await reissueStaffSetup(access, persisted.email);
    const password = randomUUID();
    await assert.rejects(setStaffPassword({ token: token(result.value.setupPath), password }), /expired/);
    const setup = { token: token(renewal.setupPath), password };
    await setStaffPassword(setup);
    await assert.rejects(setStaffPassword(setup), /expired/);
    await assert.rejects(reissueStaffSetup(access, persisted.email), /No pending/);
    const origin = process.env.BETTER_AUTH_URL!;
    const login = await auth.handler(new Request(origin + "/api/auth/sign-in/email", {
      method: "POST", headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({ email: persisted.email, password }),
    }));
    assert.equal(login.status, 200);
    const headers = new Headers({ cookie: login.headers.getSetCookie().map(c => c.split(";")[0]).join("; ") });
    const dentist = await requireAccess(headers, "patients.read");
    assert.equal(dentist.branchId, first.id);
    assert.equal(dentist.isCentral, false);
    await assert.rejects(requireAccess(headers, "patients.read", second.id), /outside your access/);
    const forbidden = await savePortfolio(new Request(origin + "/api/operations/portfolio", {
      method: "POST", headers,
      body: JSON.stringify({ kind: "doctor", id: doctorId, description: "", services: "", photo: "", verificationStatus: "VERIFIED" }),
    }));
    assert.equal(forbidden.status, 403);
  } finally {
    await prisma.auditEvent.deleteMany({ where: { OR: [{ actorId: owner }, { subjectId: userId }] } });
    await prisma.doctorAffiliation.deleteMany({ where: { doctorId } });
    await prisma.doctorDirectory.deleteMany({ where: { id: doctorId } });
    await prisma.staffSetupToken.deleteMany({ where: { userId } });
    await prisma.session.deleteMany({ where: { userId } });
    await prisma.account.deleteMany({ where: { userId } });
    await prisma.staffProfile.deleteMany({ where: { userId } });
    await prisma.user.deleteMany({ where: { id: { in: [owner, userId] } } });
    await prisma.$disconnect();
  }
});
