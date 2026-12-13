import "dotenv/config";
import assert from "node:assert/strict";
import test from "node:test";
import { randomInt, randomUUID } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { prisma } from "../../src/server/db/prisma";
import { loginPatientCard, requestPatientOtp, requirePatientSession, switchPatientProfile, verifyPatientOtp } from "../../src/server/mobile/patient-auth";
import { cardLoginSchema, manageCardAccess } from "../../src/server/mobile/card-access";
import type { AccessContext } from "../../src/server/access/access";
import { hashOtp } from "../../src/server/mobile/patient-auth-utils";
import { DEFAULT_SYSTEM_SETTINGS } from "../../src/server/settings/settings";

test("a linked phone can use Card ID without SMS, and only phone login issues OTPs", async () => {
  assert.notEqual(process.env.NODE_ENV, "production");
  const previousSettings = process.env.ALE_SETTINGS_PATH;
  const previousToken = process.env.SPARROW_SMS_TOKEN;
  const originalFetch = globalThis.fetch;
  const dir = await mkdtemp(path.join(tmpdir(), "ale-card-auth-"));
  const phone = "98" + String(randomInt(10000000, 100000000));
  const patientNumber = "TEST-" + randomUUID();
  const userId = randomUUID();
  const patientId = randomUUID();
  const [first, second] = await prisma.branch.findMany({ where: { active: true }, take: 2 });
  const access: AccessContext = { userId, isCentral: false, roleCode: "RECEPTIONIST", branchId: first.id,
    permissions: new Set(["patients.read", "patients.write"]) };
  try {
    process.env.ALE_SETTINGS_PATH = path.join(dir, "settings.json");
    await writeFile(process.env.ALE_SETTINGS_PATH, JSON.stringify(DEFAULT_SYSTEM_SETTINGS));
    await prisma.user.create({ data: { id: userId, email: userId + "@example.invalid", name: "Synthetic reception",
      branch: { connect: { id: first.id } }, role: { connect: { code: "RECEPTIONIST" } } } });
    const patient = await prisma.patient.create({ data: { id: patientId, patientNumber, name: "Synthetic Card Patient",
      registrations: { create: { branchId: first.id } } } });
    // Previously enrolled patients must still be able to use SMS while app verification is disabled.
    await prisma.patientAuthenticator.create({ data: {
      patientId: patient.id, secret: "synthetic-unused-secret", recoveryHashes: [], enabled: true,
    } });
    assert.equal(cardLoginSchema.safeParse({ action: "login", cardId: patientNumber }).success, false);
    await assert.rejects(requestPatientOtp({ identifierType: "cardId", identifier: patientNumber }), /Mobile No/);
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
    assert.equal(session.smsVerifiedAt, undefined);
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
    await prisma.patient.update({ where: { id: patientId }, data: { phone } });
    const input = { identifierType: "phone" as const, identifier: "+977" + phone };
    const live = structuredClone(DEFAULT_SYSTEM_SETTINGS);
    live.notifications.providerMode = "LIVE";
    live.notifications.sms.enabled = true;
    live.notifications.sms.senderId = "TestClinic";
    await writeFile(process.env.ALE_SETTINGS_PATH, JSON.stringify(live));
    delete process.env.SPARROW_SMS_TOKEN;
    await assert.rejects(requestPatientOtp(input), /SMS sign-in is unavailable/);
    process.env.SPARROW_SMS_TOKEN = "synthetic-test-token";
    let receivedCode = "";
    globalThis.fetch = async (url, options) => {
      assert.equal(String(url), "https://api.sparrowsms.com/v2/sms/");
      assert.equal(options?.method, "POST");
      const body = options?.body as URLSearchParams;
      assert.equal(body.get("to"), phone);
      assert.equal(body.get("from"), "TestClinic");
      assert.equal(body.get("token"), "synthetic-test-token");
      receivedCode = body.get("text")?.match(/\d{6}/)?.[0] ?? "";
      return Response.json({ response_code: 200, count: 1 });
    };
    const sent = await requestPatientOtp(input);
    assert.equal("simulatedOtp" in sent, false);
    assert.match(receivedCode, /^\d{6}$/);
    assert.equal((await verifyPatientOtp({ challengeToken: sent.challengeToken, code: receivedCode })).patient.id, patientId);
    globalThis.fetch = originalFetch;
    await prisma.verification.deleteMany({ where: { id: "patient-otp:" + hashOtp(phone, "phone") } });
    await writeFile(process.env.ALE_SETTINGS_PATH, JSON.stringify(DEFAULT_SYSTEM_SETTINGS));
    const challenge = await requestPatientOtp(input);
    assert.ok("simulatedOtp" in challenge && typeof challenge.simulatedOtp === "string");
    const verify = { challengeToken: challenge.challengeToken, code: challenge.simulatedOtp };
    await assert.rejects(requestPatientOtp(input), /wait a minute/);
    const attempts = await Promise.allSettled([verifyPatientOtp(verify), verifyPatientOtp(verify)]);
    const successes = attempts.filter(result => result.status === "fulfilled");
    assert.equal(successes.length, 1);
    const headers = new Headers({ authorization: "Bearer " + successes[0].value.token });
    assert.deepEqual((await requirePatientSession(headers)).allowedPatientIds, [patient.id]);
    await prisma.patient.update({ where: { id: patient.id }, data: { active: false } });
    await assert.rejects(requirePatientSession(headers));
  } finally {
    globalThis.fetch = originalFetch;
    if (previousToken === undefined) delete process.env.SPARROW_SMS_TOKEN;
    else process.env.SPARROW_SMS_TOKEN = previousToken;
    await prisma.verification.deleteMany({ where: { id: { in: ["patient-otp:" + hashOtp(phone, "phone"), "card-device:" + patientId, "card-pair:" + patientId] } } });
    await prisma.auditEvent.deleteMany({ where: { actorId: userId } });
    await prisma.branchPatient.deleteMany({ where: { patientId } });
    await prisma.patient.deleteMany({ where: { patientNumber } });
    await prisma.user.deleteMany({ where: { id: userId } });
    if (previousSettings === undefined) delete process.env.ALE_SETTINGS_PATH;
    else process.env.ALE_SETTINGS_PATH = previousSettings;
    await rm(dir, { recursive: true });
    await prisma.$disconnect();
  }
});
