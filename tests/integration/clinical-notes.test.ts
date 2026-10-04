import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { hashPassword } from "better-auth/crypto";
import { auth } from "../../src/server/auth/auth";
import { prisma } from "../../src/server/db/prisma";
import { GET, POST } from "../../src/app/api/clinical-notes/route";

const baseURL = process.env.BETTER_AUTH_URL;
if (!baseURL) throw new Error("BETTER_AUTH_URL is required for clinical tests.");
const password = "SyntheticClinical!123456789";
const date = new Date("2036-08-12T00:00:00.000Z");

function request(method: string, body?: object, cookie?: Headers, visitId?: string) {
  const url = `${baseURL}/api/clinical-notes${visitId ? `?visitId=${visitId}` : ""}`;
  return new Request(url, {
    method, headers: { ...Object.fromEntries(cookie ?? new Headers()), ...(body ? { "content-type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

async function signIn(email: string) {
  const response = await auth.handler(new Request(`${baseURL}/api/auth/sign-in/email`, {
    method: "POST", headers: { "content-type": "application/json", origin: baseURL! },
    body: JSON.stringify({ email, password }),
  }));
  assert.equal(response.status, 200, await response.clone().text());
  return new Headers({ cookie: response.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ") });
}

test("clinical notes persist with visit ownership, author, branch access and audit", async (t) => {
  const [branch1, branch2, patient, otherPatient, doctor1, doctor2, dentistRole, receptionistRole] = await Promise.all([
    prisma.branch.findUniqueOrThrow({ where: { code: "B1" } }),
    prisma.branch.findUniqueOrThrow({ where: { code: "B2" } }),
    prisma.patient.findUniqueOrThrow({ where: { patientNumber: "SYN-0001" } }),
    prisma.patient.findUniqueOrThrow({ where: { patientNumber: "SYN-0002" } }),
    prisma.staffProfile.findUniqueOrThrow({ where: { userId: "synthetic-dentist-b1" } }),
    prisma.staffProfile.findUniqueOrThrow({ where: { userId: "synthetic-dentist-b2" } }),
    prisma.role.findUniqueOrThrow({ where: { code: "DENTIST" } }),
    prisma.role.findUniqueOrThrow({ where: { code: "RECEPTIONIST" } }),
  ]);
  const users: string[] = [];
  const visits: string[] = [];
  const notes: string[] = [];
  try {
    for (const [branchId, roleId] of [[branch1.id, dentistRole.id], [branch2.id, dentistRole.id], [branch1.id, receptionistRole.id]]) {
      const id = randomUUID(); users.push(id);
      await prisma.user.create({ data: {
        id, name: "Synthetic clinical staff", email: `${id}@example.invalid`, roleId, branchId,
        accounts: { create: { id: randomUUID(), providerId: "credential", accountId: id, password: await hashPassword(password) } },
      } });
    }
    const clinical = await signIn(`${users[0]}@example.invalid`);
    const otherBranch = await signIn(`${users[1]}@example.invalid`);
    const reception = await signIn(`${users[2]}@example.invalid`);
    for (const [branchId, doctorId] of [[branch1.id, doctor1.id], [branch1.id, doctor1.id], [branch2.id, doctor2.id]]) {
      const visit = await prisma.visit.create({ data: { branchId, patientId: patient.id, doctorId, visitDate: date } });
      visits.push(visit.id);
    }
    const input = { visitId: visits[0], chiefComplaint: "Synthetic tooth pain", clinicalFindings: "Synthetic tenderness", diagnosis: "Synthetic diagnosis", noteText: "Synthetic clinical assessment" };

    await t.test("authentication, role, branch and validation checks", async () => {
      assert.equal((await GET(request("GET", undefined, undefined, visits[0]))).status, 401);
      assert.equal((await POST(request("POST", input))).status, 401);
      assert.equal((await GET(request("GET", undefined, reception, visits[0]))).status, 403);
      assert.equal((await POST(request("POST", input, reception))).status, 403);
      assert.equal((await GET(request("GET", undefined, otherBranch, visits[0]))).status, 403);
      assert.equal((await POST(request("POST", input, otherBranch))).status, 403);
      assert.equal((await POST(request("POST", { ...input, visitId: randomUUID() }, clinical))).status, 404);
      assert.equal((await POST(request("POST", { ...input, diagnosis: " " }, clinical))).status, 400);
      assert.equal((await POST(request("POST", { ...input, patientId: otherPatient.id }, clinical))).status, 400);
      assert.equal((await POST(request("POST", { ...input, authorId: users[1] }, clinical))).status, 400);
      assert.equal(await prisma.clinicalNote.count({ where: { visitId: visits[0] } }), 0);
    });

    await t.test("creation, persistence, author and audit", async () => {
      const response = await POST(request("POST", input, clinical));
      assert.equal(response.status, 201, await response.clone().text());
      const body = await response.json() as { note: { id: string; authorId: string; patientId: string; branchId: string; doctorId: string } };
      notes.push(body.note.id);
      assert.equal(body.note.authorId, users[0]);
      assert.equal(body.note.patientId, patient.id);
      assert.equal(body.note.branchId, branch1.id);
      assert.equal(body.note.doctorId, doctor1.id);
      const saved = await prisma.clinicalNote.findUniqueOrThrow({ where: { id: body.note.id } });
      assert.equal(saved.noteText, input.noteText);
      assert.equal(saved.visitId, visits[0]);
      assert.ok(saved.createdAt && saved.updatedAt);
      assert.equal(await prisma.auditEvent.count({ where: { subjectId: saved.id, actorId: users[0], action: "clinical_note.created" } }), 1);
      const read = await GET(request("GET", undefined, clinical, visits[0]));
      assert.equal(read.status, 200);
      assert.equal((await read.json() as { notes: { id: string }[] }).notes[0].id, saved.id);
    });

    await t.test("history stays within the same patient and branch", async () => {
      const second = await POST(request("POST", { ...input, visitId: visits[1] }, clinical));
      assert.equal(second.status, 201);
      notes.push((await second.json() as { note: { id: string } }).note.id);
      const read = await GET(request("GET", undefined, clinical, visits[1]));
      const body = await read.json() as { notes: { id: string }[]; history: { id: string }[] };
      assert.equal(body.notes.length, 1);
      assert.ok(body.history.some((note) => note.id === notes[0]));
      const cross = await GET(request("GET", undefined, otherBranch, visits[2]));
      assert.equal(cross.status, 200);
      assert.deepEqual((await cross.json() as { history: unknown[] }).history, []);
    });

    await t.test("database rejects cross-patient or cross-visit links", async () => {
      await assert.rejects(prisma.clinicalNote.create({ data: {
        visitId: visits[0], branchId: branch1.id, patientId: otherPatient.id,
        doctorId: doctor1.id, authorId: users[0], date, title: "Invalid synthetic note",
        noteText: "This must fail",
      } }), (error: unknown) => typeof error === "object" && error !== null && "code" in error && error.code === "P2003");
      assert.equal(await prisma.clinicalNote.count({ where: { visitId: visits[0] } }), 1);
    });
  } finally {
    await prisma.auditEvent.deleteMany({ where: { OR: [{ subjectId: { in: notes } }, { actorId: { in: users } }] } });
    await prisma.clinicalNote.deleteMany({ where: { visitId: { in: visits } } });
    await prisma.visit.deleteMany({ where: { id: { in: visits } } });
    await prisma.session.deleteMany({ where: { userId: { in: users } } });
    await prisma.account.deleteMany({ where: { userId: { in: users } } });
    await prisma.user.deleteMany({ where: { id: { in: users } } });
  }
});
