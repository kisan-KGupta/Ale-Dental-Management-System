import "dotenv/config";
import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { prisma } from "../../src/server/db/prisma";
import { loginPatientCard, requirePatientSession, switchPatientProfile } from "../../src/server/mobile/patient-auth";
import { cardLoginSchema } from "../../src/server/mobile/card-access";

test("patients can sign in directly with Card ID or QR token", async () => {
  assert.notEqual(process.env.NODE_ENV, "production");
  const patientNumber = "TEST-" + randomUUID();
  const patientId = randomUUID();
  const [first] = await prisma.branch.findMany({ where: { active: true }, take: 1 });
  try {
    const patient = await prisma.patient.create({
      data: {
        id: patientId,
        patientNumber,
        name: "Synthetic Card Patient",
        registrations: { create: { branchId: first.id } },
      },
    });
    assert.equal(cardLoginSchema.safeParse({ cardId: "" }).success, false);
    assert.equal(cardLoginSchema.safeParse({ cardId: patientNumber }).success, true);
    await assert.rejects(loginPatientCard({ cardId: "TEST-OTHER" }));

    const login = await loginPatientCard({ cardId: patientNumber.toLowerCase() });
    assert.equal(login.patient.id, patientId);
    assert.equal((await loginPatientCard({ cardId: patient.qrToken })).patient.id, patientId);

    const cardHeaders = new Headers({ authorization: "Bearer " + login.token });
    const session = await requirePatientSession(cardHeaders);
    assert.deepEqual(session.allowedPatientIds, [patientId]);
    await assert.rejects(switchPatientProfile(session, randomUUID()));

    await prisma.patient.update({ where: { id: patient.id }, data: { active: false } });
    await assert.rejects(requirePatientSession(cardHeaders));
    await assert.rejects(loginPatientCard({ cardId: patientNumber }));
  } finally {
    await prisma.branchPatient.deleteMany({ where: { patientId } });
    await prisma.patient.deleteMany({ where: { patientNumber } });
    await prisma.$disconnect();
  }
});
