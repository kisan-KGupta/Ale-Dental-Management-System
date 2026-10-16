import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { hashPassword } from "better-auth/crypto";
import { auth } from "../../src/server/auth/auth";
import { AccessError, requireAccess } from "../../src/server/access/access";
import { prisma } from "../../src/server/db/prisma";
import {
  GET as listPatientsRoute,
  POST as registerPatientRoute,
} from "../../src/app/api/patients/route";
import { POST as attachPatientRoute } from "../../src/app/api/patients/attach/route";
import { POST as createStaffRoute } from "../../src/app/api/staff/route";
import { POST as setPasswordRoute } from "../../src/app/api/staff/set-password/route";
import { POST as reissueSetupRoute } from "../../src/app/api/staff/setup-link/route";

const baseURL: string = process.env.BETTER_AUTH_URL ?? "";
if (!baseURL)
  throw new Error("BETTER_AUTH_URL is required for auth integration tests.");

async function signIn(email: string, password: string) {
  const response = await auth.handler(
    new Request(`${baseURL}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: baseURL },
      body: JSON.stringify({ email, password }),
    }),
  );
  assert.equal(response.status, 200, await response.text());
  const cookie = response.headers
    .getSetCookie()
    .map((header) => header.split(";")[0])
    .filter(Boolean)
    .join("; ");
  assert.ok(cookie.includes("session_token"));
  return new Headers({ cookie });
}

function apiRequest(path: string, body: object, headers = new Headers()) {
  return new Request(`${baseURL}${path}`, {
    method: "POST",
    headers: {
      ...Object.fromEntries(headers),
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

test("public staff signup is disabled and anonymous API access is rejected", async () => {
  const response = await auth.handler(
    new Request(`${baseURL}/api/auth/sign-up/email`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: baseURL },
      body: JSON.stringify({
        name: "Synthetic applicant",
        email: `${randomUUID()}@example.invalid`,
        password: "SyntheticOnly!123456789",
      }),
    }),
  );
  assert.notEqual(response.status, 200);
  await assert.rejects(
    requireAccess(new Headers(), "patients.read"),
    (error: unknown) => error instanceof AccessError && error.status === 401,
  );
  const apiResponse = await listPatientsRoute(
    new Request(`${baseURL}/api/patients`),
  );
  assert.equal(apiResponse.status, 401);
});

test("local bootstrap creates a synthetic administrator without public signup", async () => {
  const email = `${randomUUID()}@example.invalid`;
  const password = "SyntheticBootstrap!123456789";
  let userId = "";
  try {
    const result = spawnSync(
      process.execPath,
      ["node_modules/tsx/dist/cli.mjs", "scripts/bootstrap-staff.ts"],
      {
        cwd: process.cwd(),
        env: {
          ...process.env,
          BOOTSTRAP_STAFF_EMAIL: email,
          BOOTSTRAP_STAFF_PASSWORD: password,
          BOOTSTRAP_STAFF_NAME: "Synthetic bootstrap administrator",
          BOOTSTRAP_STAFF_ROLE: "SUPER_ADMIN",
          BOOTSTRAP_STAFF_BRANCH: "",
        },
        encoding: "utf8",
      },
    );
    assert.equal(result.status, 0, result.stderr);
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    userId = user.id;
    assert.equal(user.branchId, null);
    const headers = await signIn(email, password);
    const access = await requireAccess(headers, "staff.manage");
    assert.equal(access.isCentral, true);
  } finally {
    if (userId) {
      await prisma.session.deleteMany({ where: { userId } });
      await prisma.account.deleteMany({ where: { userId } });
      await prisma.user.delete({ where: { id: userId } });
    }
  }
});

test("database-backed sessions enforce permissions, branch scope, and deactivation", async () => {
  const [firstBranch, secondBranch, receptionistRole, assistantRole] =
    await Promise.all([
      prisma.branch.findUniqueOrThrow({ where: { code: "B1" } }),
      prisma.branch.findUniqueOrThrow({ where: { code: "B2" } }),
      prisma.role.findUniqueOrThrow({ where: { code: "RECEPTIONIST" } }),
      prisma.role.findUniqueOrThrow({ where: { code: "ADMIN_ASSISTANT" } }),
    ]);
  const password = "SyntheticOnly!123456789";
  const userIds: string[] = [];
  const patientIds: string[] = [];
  try {
    for (const [roleId, branchId] of [
      [receptionistRole.id, firstBranch.id],
      [assistantRole.id, null],
    ] as const) {
      const id = randomUUID();
      userIds.push(id);
      await prisma.user.create({
        data: {
          id,
          name: "Synthetic staff account",
          email: `${id}@example.invalid`,
          roleId,
          branchId,
          emailVerified: true,
          accounts: {
            create: {
              id: randomUUID(),
              providerId: "credential",
              accountId: id,
              password: await hashPassword(password),
            },
          },
        },
      });
    }

    const receptionistHeaders = await signIn(
      `${userIds[0]}@example.invalid`,
      password,
    );
    const ownBranch = await requireAccess(
      receptionistHeaders,
      "patients.read",
      firstBranch.id,
    );
    assert.equal(ownBranch.branchId, firstBranch.id);
    assert.equal(ownBranch.isCentral, false);
    const ownPatientsResponse = await listPatientsRoute(
      new Request(`${baseURL}/api/patients`, { headers: receptionistHeaders }),
    );
    assert.equal(ownPatientsResponse.status, 200);
    const ownPatients = (await ownPatientsResponse.json()) as {
      patients: { patientNumber: string }[];
    };
    const permittedNumbers = new Set((await prisma.branchPatient.findMany({ where: { branchId: firstBranch.id }, select: { patient: { select: { patientNumber: true } } } })).map(item => item.patient.patientNumber));
    assert.ok(ownPatients.patients.length > 0);
    assert.ok(ownPatients.patients.every(patient => permittedNumbers.has(patient.patientNumber)));
    const forbiddenCreate = await registerPatientRoute(
      new Request(`${baseURL}/api/patients`, {
        method: "POST",
        headers: {
          ...Object.fromEntries(receptionistHeaders),
          "content-type": "application/json",
        },
        body: JSON.stringify({
          branchId: secondBranch.id,
          name: "Synthetic Third Patient",
        }),
      }),
    );
    assert.equal(forbiddenCreate.status, 403);
    const createdResponse = await registerPatientRoute(
      new Request(`${baseURL}/api/patients`, {
        method: "POST",
        headers: {
          ...Object.fromEntries(receptionistHeaders),
          "content-type": "application/json",
        },
        body: JSON.stringify({ name: "Synthetic Third Patient" }),
      }),
    );
    assert.equal(
      createdResponse.status,
      201,
      await createdResponse.clone().text(),
    );
    const { patient: createdPatient } = (await createdResponse.json()) as {
      patient: { id: string; patientNumber: string };
    };
    patientIds.push(createdPatient.id);
    assert.match(createdPatient.patientNumber, /^ALE-\d{6,}$/);
    const audit = await prisma.auditEvent.findFirstOrThrow({
      where: { subject: "patient", subjectId: createdPatient.id },
    });
    assert.equal(audit.actorId, userIds[0]);
    assert.equal(audit.branchId, firstBranch.id);
    await assert.rejects(
      requireAccess(receptionistHeaders, "patients.read", secondBranch.id),
      (error: unknown) => error instanceof AccessError && error.status === 403,
    );
    await assert.rejects(
      requireAccess(receptionistHeaders, "clinical.write", firstBranch.id),
      (error: unknown) => error instanceof AccessError && error.status === 403,
    );

    const assistantHeaders = await signIn(
      `${userIds[1]}@example.invalid`,
      password,
    );
    const crossBranch = await requireAccess(
      assistantHeaders,
      "patients.read",
      secondBranch.id,
    );
    assert.equal(crossBranch.branchId, secondBranch.id);
    assert.equal(crossBranch.isCentral, true);
    const crossBranchResponse = await listPatientsRoute(
      new Request(`${baseURL}/api/patients?branchId=${secondBranch.id}`, {
        headers: assistantHeaders,
      }),
    );
    assert.equal(crossBranchResponse.status, 200);
    const crossBranchPatients = (await crossBranchResponse.json()) as {
      patients: { patientNumber: string }[];
    };
    assert.deepEqual(
      crossBranchPatients.patients.map((patient) => patient.patientNumber),
      ["SYN-0001"],
    );

    await prisma.user.update({
      where: { id: userIds[0] },
      data: { active: false },
    });
    await assert.rejects(
      requireAccess(receptionistHeaders, "patients.read", firstBranch.id),
      (error: unknown) => error instanceof AccessError && error.status === 403,
    );
  } finally {
    await prisma.auditEvent.deleteMany({
      where: { subjectId: { in: patientIds } },
    });
    await prisma.branchPatient.deleteMany({
      where: { patientId: { in: patientIds } },
    });
    await prisma.patient.deleteMany({ where: { id: { in: patientIds } } });
    await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.account.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }
});

test("administrator provisions staff with a one-time password link and logout revokes the session", async () => {
  const [adminRole, receptionistRole, branchAdminRole, assistantRole, branch, otherBranch] = await Promise.all([
    prisma.role.findUniqueOrThrow({ where: { code: "SUPER_ADMIN" } }),
    prisma.role.findUniqueOrThrow({ where: { code: "RECEPTIONIST" } }),
    prisma.role.findUniqueOrThrow({ where: { code: "BRANCH_ADMIN" } }),
    prisma.role.findUniqueOrThrow({ where: { code: "ADMIN_ASSISTANT" } }),
    prisma.branch.findUniqueOrThrow({ where: { code: "B2" } }),
    prisma.branch.findUniqueOrThrow({ where: { code: "B1" } }),
  ]);
  const adminId = randomUUID();
  const branchAdminId = randomUUID();
  const email = `${randomUUID()}@example.invalid`;
  const adminPassword = "SyntheticAdmin!123456789";
  const staffPassword = "SyntheticStaff!123456789";
  let staffId = "";
  try {
    await prisma.user.create({
      data: {
        id: adminId,
        name: "Synthetic central administrator",
        email: `${adminId}@example.invalid`,
        roleId: adminRole.id,
        accounts: { create: {
          id: randomUUID(), providerId: "credential", accountId: adminId,
          password: await hashPassword(adminPassword),
        } },
      },
    });
    await prisma.user.create({ data: {
      id: branchAdminId, name: "Synthetic branch administrator",
      email: `${branchAdminId}@example.invalid`,
      roleId: branchAdminRole.id, branchId: branch.id,
      accounts: { create: {
        id: randomUUID(), providerId: "credential", accountId: branchAdminId,
        password: await hashPassword(adminPassword),
      } },
    } });
    const adminHeaders = await signIn(`${adminId}@example.invalid`, adminPassword);
    const branchAdminHeaders = await signIn(`${branchAdminId}@example.invalid`, adminPassword);
    const centralRoleDenied = await createStaffRoute(apiRequest("/api/staff", {
      name: "Synthetic central person", email: `${randomUUID()}@example.invalid`,
      roleCode: assistantRole.code,
    }, branchAdminHeaders));
    assert.equal(centralRoleDenied.status, 400);
    const otherBranchDenied = await createStaffRoute(apiRequest("/api/staff", {
      name: "Synthetic other branch person", email: `${randomUUID()}@example.invalid`,
      roleCode: receptionistRole.code, branchId: otherBranch.id,
    }, branchAdminHeaders));
    assert.equal(otherBranchDenied.status, 400);
    const unauthenticated = await createStaffRoute(apiRequest("/api/staff", {
      name: "Synthetic staff", email, roleCode: receptionistRole.code, branchId: branch.id,
    }));
    assert.equal(unauthenticated.status, 401);
    const created = await createStaffRoute(apiRequest("/api/staff", {
      name: "Synthetic staff", email, roleCode: receptionistRole.code, branchId: branch.id,
    }, adminHeaders));
    assert.equal(created.status, 201, await created.clone().text());
    const result = (await created.json()) as { staff: { id: string }; setupPath: string };
    staffId = result.staff.id;
    assert.match(result.setupPath, /^\/setup-password\?token=/);
    const firstToken = new URL(result.setupPath, baseURL).searchParams.get("token");
    assert.ok(firstToken);
    await prisma.staffSetupToken.updateMany({
      where: { userId: staffId },
      data: { expiresAt: new Date(Date.now() - 1_000) },
    });
    const expired = await setPasswordRoute(apiRequest("/api/staff/set-password", {
      token: firstToken, password: staffPassword,
    }));
    assert.equal(expired.status, 400);
    const noPasswordYet = await auth.handler(apiRequest("/api/auth/sign-in/email", {
      email, password: staffPassword,
    }, new Headers({ origin: baseURL })));
    assert.notEqual(noPasswordYet.status, 200);
    const duplicate = await createStaffRoute(apiRequest("/api/staff", {
      name: "Synthetic staff", email, roleCode: receptionistRole.code, branchId: branch.id,
    }, adminHeaders));
    assert.equal(duplicate.status, 409);
    const renewed = await reissueSetupRoute(apiRequest("/api/staff/setup-link", { email }, adminHeaders));
    assert.equal(renewed.status, 200);
    const renewedBody = (await renewed.json()) as { setupPath: string };
    const secondToken = new URL(renewedBody.setupPath, baseURL).searchParams.get("token");
    assert.ok(secondToken);
    assert.notEqual(firstToken, secondToken);
    const oldLink = await setPasswordRoute(apiRequest("/api/staff/set-password", {
      token: firstToken, password: staffPassword,
    }));
    assert.equal(oldLink.status, 400);
    const tooShort = await setPasswordRoute(apiRequest("/api/staff/set-password", {
      token: secondToken, password: "short",
    }));
    assert.equal(tooShort.status, 400);
    const setup = await setPasswordRoute(apiRequest("/api/staff/set-password", {
      token: secondToken, password: staffPassword,
    }));
    assert.equal(setup.status, 200, await setup.clone().text());
    const reused = await setPasswordRoute(apiRequest("/api/staff/set-password", {
      token: secondToken, password: staffPassword,
    }));
    assert.equal(reused.status, 400);
    const wrongPassword = await auth.handler(apiRequest("/api/auth/sign-in/email", {
      email, password: "IncorrectPassword!123",
    }, new Headers({ origin: baseURL })));
    assert.notEqual(wrongPassword.status, 200);
    const staffHeaders = await signIn(email, staffPassword);
    const access = await requireAccess(staffHeaders, "patients.read", branch.id);
    assert.equal(access.branchId, branch.id);
    const forbidden = await createStaffRoute(apiRequest("/api/staff", {
      name: "Another synthetic staff", email: `${randomUUID()}@example.invalid`,
      roleCode: receptionistRole.code, branchId: branch.id,
    }, staffHeaders));
    assert.equal(forbidden.status, 403);
    const signedOut = await auth.handler(new Request(`${baseURL}/api/auth/sign-out`, {
      method: "POST",
      headers: { ...Object.fromEntries(staffHeaders), origin: baseURL },
    }));
    assert.equal(signedOut.status, 200, await signedOut.clone().text());
    await assert.rejects(
      requireAccess(staffHeaders, "patients.read", branch.id),
      (error: unknown) => error instanceof AccessError && error.status === 401,
    );
  } finally {
    const ids = [adminId, branchAdminId, ...(staffId ? [staffId] : [])];
    await prisma.auditEvent.deleteMany({ where: { OR: [
      { actorId: { in: ids } }, { subjectId: { in: ids } },
    ] } });
    await prisma.session.deleteMany({ where: { userId: { in: ids } } });
    await prisma.staffSetupToken.deleteMany({ where: { userId: { in: ids } } });
    await prisma.account.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  }
});

test("patient registration warns about duplicates and existing IDs attach to another branch", async () => {
  const [firstBranch, secondBranch, role, existing] = await Promise.all([
    prisma.branch.findUniqueOrThrow({ where: { code: "B1" } }),
    prisma.branch.findUniqueOrThrow({ where: { code: "B2" } }),
    prisma.role.findUniqueOrThrow({ where: { code: "RECEPTIONIST" } }),
    prisma.patient.findUniqueOrThrow({ where: { patientNumber: "SYN-0002" } }),
  ]);
  const userIds: string[] = [];
  let createdId = "";
  try {
    for (const branch of [firstBranch, secondBranch]) {
      const id = randomUUID();
      userIds.push(id);
      await prisma.user.create({ data: {
        id, name: "Synthetic receptionist", email: `${id}@example.invalid`,
        roleId: role.id, branchId: branch.id,
        accounts: { create: {
          id: randomUUID(), providerId: "credential", accountId: id,
          password: await hashPassword("SyntheticOnly!123456789"),
        } },
      } });
    }
    const firstHeaders = await signIn(`${userIds[0]}@example.invalid`, "SyntheticOnly!123456789");
    const secondHeaders = await signIn(`${userIds[1]}@example.invalid`, "SyntheticOnly!123456789");
    const invalid = await registerPatientRoute(apiRequest("/api/patients", {
      name: "A", phone: "123",
    }, firstHeaders));
    assert.equal(invalid.status, 400);
    const duplicate = await registerPatientRoute(apiRequest("/api/patients", {
      name: existing.name,
    }, firstHeaders));
    assert.equal(duplicate.status, 409);
    const confirmed = await registerPatientRoute(apiRequest("/api/patients", {
      name: existing.name, confirmPossibleDuplicate: true,
    }, firstHeaders));
    assert.equal(confirmed.status, 201, await confirmed.clone().text());
    const { patient: created } = (await confirmed.json()) as { patient: { id: string; patientNumber: string } };
    createdId = created.id;
    const refreshed = await listPatientsRoute(new Request(`${baseURL}/api/patients`, { headers: firstHeaders }));
    const refreshedBody = (await refreshed.json()) as { patients: { id: string }[] };
    assert.ok(refreshedBody.patients.some((patient) => patient.id === createdId));
    const crossBranch = await attachPatientRoute(apiRequest("/api/patients/attach", {
      branchId: secondBranch.id, patientNumber: existing.patientNumber,
      name: existing.name, identityConfirmed: true,
    }, firstHeaders));
    assert.equal(crossBranch.status, 403);
    const wrongName = await attachPatientRoute(apiRequest("/api/patients/attach", {
      patientNumber: existing.patientNumber, name: "Wrong Synthetic Person", identityConfirmed: true,
    }, secondHeaders));
    assert.equal(wrongName.status, 400);
    const attached = await attachPatientRoute(apiRequest("/api/patients/attach", {
      patientNumber: existing.patientNumber, name: existing.name, identityConfirmed: true,
    }, secondHeaders));
    assert.equal(attached.status, 201, await attached.clone().text());
    const secondView = await listPatientsRoute(new Request(`${baseURL}/api/patients`, { headers: secondHeaders }));
    const secondBody = (await secondView.json()) as { patients: { id: string }[] };
    assert.ok(secondBody.patients.some((patient) => patient.id === existing.id));
    const repeated = await attachPatientRoute(apiRequest("/api/patients/attach", {
      patientNumber: existing.patientNumber, name: existing.name, identityConfirmed: true,
    }, secondHeaders));
    assert.equal(repeated.status, 409);
  } finally {
    await prisma.auditEvent.deleteMany({ where: { OR: [
      { subjectId: existing.id, branchId: secondBranch.id },
      ...(createdId ? [{ subjectId: createdId }] : []),
    ] } });
    await prisma.branchPatient.deleteMany({ where: { OR: [
      { branchId: secondBranch.id, patientId: existing.id },
      ...(createdId ? [{ patientId: createdId }] : []),
    ] } });
    if (createdId) await prisma.patient.delete({ where: { id: createdId } });
    await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.account.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }
});
