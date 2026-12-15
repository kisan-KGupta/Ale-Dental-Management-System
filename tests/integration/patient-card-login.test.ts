import "dotenv/config";
import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { prisma } from "../../src/server/db/prisma";
import { loginPatientCard, requirePatientSession, switchPatientProfile } from "../../src/server/mobile/patient-auth";
import { cardLoginSchema, manageCardAccess } from "../../src/server/mobile/card-access";
import type { AccessContext } from "../../src/server/access/access";

test("a linked phone can use Card ID and QR without SMS", async () => {
  assert.notEqual(process.env.NODE_ENV, "production");
  const patientNumber = "TEST-" + randomUUID();
  const userId = randomUUID();
  const patientId = randomUUID();
  const [first, second] = await prisma.branch.findMany({ where: { active: true }, take: 2 });
  const access: AccessContext = { userId, isCentral: false, roleCode: "RECEPTIONIST", branchId: first.id,
    permissions: new Set(["patients.read", "patients.write"]) };
  try {
    await prisma.user.create({ data: { id: userId, email: userId + "@example.invalid", name: "Synthetic reception",
      branch: { connect: { id: first.id } }, role: { connect: { code: "RECEPTIONIST" } } } });
    const patient = await prisma.patient.create({ data: { id: patientId, patientNumber, name: "Synthetic Card Patient",
      registrations: { create: { branchId: first.id } } } });
    assert.equal(cardLoginSchema.safeParse({ action: "login", cardId: patientNumber }).success, false);
    await assert.rejects(manageCardAccess({ ...access, branchId: second.id }, patientId, "issue"), /unavailable/);
    await assert.rejects(manageCardAccess({ ...access, roleCode: "DENTIST" }, patientId, "issue"), /authorised/);
    const issued = await manageCardAccess(access, patientId, "issue");
    assert.ok(issued.ticket);
    const link = { action: "link" as const, ticket: issued.ticket, cardId: patientNumber };
    await assert.rejects(loginPatientCard({ ...link, cardId: "TEST-OTHER" }));
    const claims = await Promise.allSettled([loginPatientCard(link), loginPatientCard(link)]);
    const winners = claims.filter(result => result.status === "fulfilled");
    assert.equal(winners.length, 1);
    const deviceKey = winners[0].value.deviceKey;
    assert.ok(deviceKey);
    const card = { action: "login" as const, cardId: patientNumber.toLowerCase(), deviceKey };
    await assert.rejects(loginPatientCard({ ...card, deviceKey: "a".repeat(43) }));
    await assert.rejects(loginPatientCard({ ...card, cardId: "TEST-OTHER" }));
    const login = await loginPatientCard(card);
    assert.equal(login.patient.id, patientId);
    assert.equal((await loginPatientCard({ ...card, cardId: patient.qrToken })).patient.id, patientId);
    const cardHeaders = new Headers({ authorization: "Bearer " + login.token });
    const session = await requirePatientSession(cardHeaders);
    assert.deepEqual(session.allowedPatientIds, [patientId]);
    await assert.rejects(switchPatientProfile(session, randomUUID()));
    const replacement = await manageCardAccess(access, patientId, "issue");
    const renewed = await loginPatientCard({ ...link, ticket: replacement.ticket! });
    await assert.rejects(requirePatientSession(cardHeaders));
    await assert.rejects(loginPatientCard(card));
    await manageCardAccess(access, patientId, "revoke");
    await assert.rejects(requirePatientSession(new Headers({ authorization: "Bearer " + renewed.token })));
    const expiring = await manageCardAccess(access, patientId, "issue");
    await prisma.verification.update({ where: { id: "card-pair:" + patientId }, data: { expiresAt: new Date(0) } });
    await assert.rejects(loginPatientCard({ ...link, ticket: expiring.ticket! }));
    const activeAgain = await manageCardAccess(access, patientId, "issue");
    const activeLogin = await loginPatientCard({ ...link, ticket: activeAgain.ticket! });
    const headers = new Headers({ authorization: "Bearer " + activeLogin.token });
    assert.deepEqual((await requirePatientSession(headers)).allowedPatientIds, [patient.id]);
    await prisma.patient.update({ where: { id: patient.id }, data: { active: false } });
    await assert.rejects(requirePatientSession(headers));
  } finally {
    await prisma.verification.deleteMany({ where: { id: { in: ["card-device:" + patientId, "card-pair:" + patientId] } } });
    await prisma.auditEvent.deleteMany({ where: { actorId: userId } });
    await prisma.branchPatient.deleteMany({ where: { patientId } });
    await prisma.patient.deleteMany({ where: { patientNumber } });
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
  }
});
