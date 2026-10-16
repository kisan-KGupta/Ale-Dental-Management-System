import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { Client, type QueryResult } from "pg";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required for database integration tests.");
}

async function withRollback(run: (db: Client) => Promise<void>) {
  const db = new Client({ connectionString });
  await db.connect();
  try {
    await db.query("BEGIN");
    await run(db);
  } finally {
    await db.query("ROLLBACK");
    await db.end();
  }
}

async function expectConstraint(
  db: Client,
  sql: string,
  values: unknown[],
  expectedCode: string,
) {
  await db.query("SAVEPOINT expected_failure");
  try {
    await db.query(sql, values);
    assert.fail(`Expected PostgreSQL error ${expectedCode}`);
  } catch (error) {
    assert.equal((error as { code?: string }).code, expectedCode);
  } finally {
    await db.query("ROLLBACK TO SAVEPOINT expected_failure");
    await db.query("RELEASE SAVEPOINT expected_failure");
  }
}

async function seeded<T>(db: Client, sql: string, values: unknown[] = []) {
  const result: QueryResult<T & object> = await db.query(sql, values);
  assert.ok(result.rows[0], `Missing synthetic seed for ${sql}`);
  return result.rows[0];
}

test("one patient identity is registered at two separate branches", async () => {
  await withRollback(async (db) => {
    const patient = await seeded<{ id: string }>(
      db,
      'SELECT "id" FROM "Patient" WHERE "patientNumber" = $1',
      ["SYN-0001"],
    );
    const registrations = await db.query(
      'SELECT "branchId" FROM "BranchPatient" WHERE "patientId" = $1',
      [patient.id],
    );
    assert.equal(registrations.rowCount, 2);

    const thirdBranchId = randomUUID();
    await db.query(
      'INSERT INTO "Branch" ("id", "code", "name", "updatedAt") VALUES ($1, $2, $3, NOW())',
      [thirdBranchId, `TEST-${randomUUID()}`, "Temporary synthetic branch"],
    );
    await expectConstraint(
      db,
      'INSERT INTO "Invoice" ("id", "reference", "idempotencyKey", "branchId", "patientId", "invoiceDate", "subtotalPaisa", "totalPaisa", "visitId", "createdById") VALUES ($1, $2, $3, $4, $5, CURRENT_DATE, 100, 100, $6, $7)',
      [randomUUID(), randomUUID(), randomUUID(), thirdBranchId, patient.id, randomUUID(), "synthetic-dentist-b1"],
      "23503",
    );
  });
});

test("central and branch staff assignments are enforced by the database", async () => {
  await withRollback(async (db) => {
    const branch = await seeded<{ id: string }>(
      db,
      'SELECT "id" FROM "Branch" WHERE "code" = $1',
      ["B1"],
    );
    const otherBranch = await seeded<{ id: string }>(
      db,
      'SELECT "id" FROM "Branch" WHERE "code" = $1',
      ["B2"],
    );
    const centralRole = await seeded<{ id: string }>(
      db,
      'SELECT "id" FROM "Role" WHERE "code" = $1',
      ["SUPER_ADMIN"],
    );
    const dentistRole = await seeded<{ id: string }>(
      db,
      'SELECT "id" FROM "Role" WHERE "code" = $1',
      ["DENTIST"],
    );
    await expectConstraint(
      db,
      'INSERT INTO "User" ("id", "name", "email", "roleId", "branchId", "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW())',
      [
        randomUUID(),
        "Synthetic central user",
        `${randomUUID()}@example.invalid`,
        centralRole.id,
        branch.id,
      ],
      "P0001",
    );
    await expectConstraint(
      db,
      'INSERT INTO "User" ("id", "name", "email", "roleId", "updatedAt") VALUES ($1, $2, $3, $4, NOW())',
      [
        randomUUID(),
        "Synthetic branch user",
        `${randomUUID()}@example.invalid`,
        dentistRole.id,
      ],
      "P0001",
    );
    const userId = randomUUID();
    await db.query(
      'INSERT INTO "User" ("id", "name", "email", "roleId", "branchId", "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW())',
      [
        userId,
        "Synthetic dentist",
        `${randomUUID()}@example.invalid`,
        dentistRole.id,
        branch.id,
      ],
    );
    await expectConstraint(
      db,
      'INSERT INTO "StaffProfile" ("id", "userId", "branchId", "designation") VALUES ($1, $2, $3, $4)',
      [randomUUID(), userId, otherBranch.id, "Dentist"],
      "23503",
    );
  });
});

test("money and overlapping doctor appointment constraints reject invalid writes", async () => {
  await withRollback(async (db) => {
    const branch = await seeded<{ id: string }>(
      db,
      'SELECT "id" FROM "Branch" WHERE "code" = $1',
      ["B1"],
    );
    const patient = await seeded<{ id: string }>(
      db,
      'SELECT "id" FROM "Patient" WHERE "patientNumber" = $1',
      ["SYN-0001"],
    );
    const service = await seeded<{ id: string }>(
      db,
      'SELECT "id" FROM "Service" WHERE "code" = $1',
      ["DEMO_CONSULT"],
    );
    await expectConstraint(
      db,
      'UPDATE "BranchPrice" SET "amountPaisa" = -1 WHERE "branchId" = $1 AND "serviceId" = $2',
      [branch.id, service.id],
      "23514",
    );

    const role = await seeded<{ id: string }>(
      db,
      'SELECT "id" FROM "Role" WHERE "code" = $1',
      ["DENTIST"],
    );
    const userId = randomUUID();
    const doctorId = randomUUID();
    await db.query(
      'INSERT INTO "User" ("id", "name", "email", "roleId", "branchId", "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW())',
      [
        userId,
        "Synthetic dentist",
        `${randomUUID()}@example.invalid`,
        role.id,
        branch.id,
      ],
    );
    await db.query(
      'INSERT INTO "StaffProfile" ("id", "userId", "branchId", "designation") VALUES ($1, $2, $3, $4)',
      [doctorId, userId, branch.id, "Dentist"],
    );
    const appointmentSql =
      'INSERT INTO "Appointment" ("id", "branchId", "patientId", "doctorId", "date", "startTime", "endTime", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())';
    await db.query(appointmentSql, [
      randomUUID(),
      branch.id,
      patient.id,
      doctorId,
      "2031-01-01",
      "09:00",
      "09:30",
    ]);
    await expectConstraint(
      db,
      appointmentSql,
      [
        randomUUID(),
        branch.id,
        patient.id,
        doctorId,
        "2031-01-01",
        "09:15",
        "09:45",
      ],
      "23P01",
    );
    await db.query(appointmentSql, [
      randomUUID(),
      branch.id,
      patient.id,
      doctorId,
      "2031-01-01",
      "09:30",
      "10:00",
    ]);
  });
});
