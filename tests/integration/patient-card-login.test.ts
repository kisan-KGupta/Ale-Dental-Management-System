import "dotenv/config";
import { createOTP } from "@better-auth/utils/otp";
import { base32 } from "@better-auth/utils/base32";
import { POST as authenticator } from "../../src/app/api/mobile/auth/authenticator/route";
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
    const send = (body: object) => authenticator(new Request("http://localhost/api/mobile/auth/authenticator", {
      method: "POST", headers, body: JSON.stringify(body),
    }));
    const setup = await (await send({ action: "setup" })).json();
    const code = await createOTP(base32.decode(setup.key)).totp();
    const confirmed = await (await send({ action: "confirm", code })).json();
    assert.ok(confirmed.patient.authenticatorEnabled);
    await assert.rejects(requirePatientSession(headers));
    const card = { action: "login", identifier: patient.qrToken };
    assert.equal((await send({ ...card, code })).status, 401);
    const recovery = { ...card, code: setup.backupCodes[0] };
    const logins = await Promise.all([send(recovery), send(recovery)]);
    assert.deepEqual(logins.map(r => r.status).sort(), [200, 401]);
    const login = await logins.find(r => r.ok)!.json();
    headers.set("authorization", "Bearer " + login.token);
    assert.equal((await requirePatientSession(headers)).patientId, patient.id);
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
