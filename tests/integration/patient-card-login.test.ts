import "dotenv/config";
import assert from "node:assert/strict";
import test from "node:test";
import { randomInt, randomUUID } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { prisma } from "../../src/server/db/prisma";
import { requestPatientOtp, requirePatientSession, verifyPatientOtp } from "../../src/server/mobile/patient-auth";
import { hashOtp } from "../../src/server/mobile/patient-auth-utils";
import { DEFAULT_SYSTEM_SETTINGS } from "../../src/server/settings/settings";

test("a scanned patient ID opens only its verified record and each SMS code works once", async () => {
  assert.notEqual(process.env.NODE_ENV, "production");
  const previousSettings = process.env.ALE_SETTINGS_PATH;
  const dir = await mkdtemp(path.join(tmpdir(), "ale-card-auth-"));
  const phone = "98" + String(randomInt(10000000, 100000000));
  const patientNumber = "TEST-" + randomUUID();
  try {
    process.env.ALE_SETTINGS_PATH = path.join(dir, "settings.json");
    await writeFile(process.env.ALE_SETTINGS_PATH, JSON.stringify(DEFAULT_SYSTEM_SETTINGS));
    const patient = await prisma.patient.create({ data: { patientNumber, phone, name: "Synthetic Card Patient" } });
    // Previously enrolled patients must still be able to use SMS while app verification is disabled.
    await prisma.patientAuthenticator.create({ data: {
      patientId: patient.id, secret: "synthetic-unused-secret", recoveryHashes: [], enabled: true,
    } });
    const input = { identifierType: "cardId" as const, identifier: patientNumber };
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
    await prisma.verification.deleteMany({ where: { id: "patient-otp:" + hashOtp(phone, "phone") } });
    await prisma.patient.deleteMany({ where: { patientNumber } });
    if (previousSettings === undefined) delete process.env.ALE_SETTINGS_PATH;
    else process.env.ALE_SETTINGS_PATH = previousSettings;
    await rm(dir, { recursive: true });
    await prisma.$disconnect();
  }
});
