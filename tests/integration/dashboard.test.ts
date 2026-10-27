import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { hashPassword } from "better-auth/crypto";
import { auth } from "../../src/server/auth/auth";
import { prisma } from "../../src/server/db/prisma";
import { GET as dashboardRoute } from "../../src/app/api/dashboard/route";
import { dashboardSummary } from "../../src/server/dashboard/summary";

const baseURL = process.env.BETTER_AUTH_URL ?? "";
if (!baseURL) throw new Error("BETTER_AUTH_URL is required.");
const password = "SyntheticDashboard!123456789";
const date = "2038-02-03";

async function signIn(email: string) {
  const response = await auth.handler(new Request(`${baseURL}/api/auth/sign-in/email`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: baseURL },
    body: JSON.stringify({ email, password }),
  }));
  assert.equal(response.status, 200, await response.clone().text());
  return new Headers({ cookie: response.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ") });
}

const request = (path: string, headers = new Headers()) => new Request(`${baseURL}${path}`, { headers });

test("dashboard uses Nepal day boundaries and counts every appointment beyond the display limit", async () => {
  const branch = await prisma.branch.findUniqueOrThrow({ where: { code: "B1" } });
  const doctor = await prisma.staffProfile.findFirstOrThrow({ where: { branchId: branch.id, user: { role: { code: "DENTIST" } } } });
  const id = randomUUID();
  const targetDate = "2039-04-05";
  const access = { userId: doctor.userId, roleCode: "SUPER_ADMIN", isCentral: true, branchId: null, permissions: new Set(["lab.read"]) };
  const patient = await prisma.patient.create({ data: { patientNumber: `SYN-DASH-BOUND-${id}`, name: "Synthetic dashboard boundary" } });
  try {
    await prisma.branchPatient.create({ data: { branchId: branch.id, patientId: patient.id } });
    await prisma.appointment.createMany({ data: Array.from({ length: 101 }, () => ({
      id: randomUUID(), branchId: branch.id, patientId: patient.id, doctorId: doctor.id,
      date: new Date(`${targetDate}T00:00:00Z`), startTime: new Date("1970-01-01T10:00:00Z"),
      endTime: new Date("1970-01-01T10:30:00Z"), status: "CANCELLED" as const,
    })) });
    for (const [index, timestamp] of ["2039-04-04T18:14:59Z", "2039-04-04T18:15:00Z", "2039-04-05T18:14:59Z", "2039-04-05T18:15:00Z"].entries()) {
      await prisma.labOrder.create({ data: {
        reference: `SYN-DASH-${id}-${index}`, idempotencyKey: randomUUID(), requestHash: "synthetic",
        branchId: branch.id, patientId: patient.id, referringDoctorId: doctor.id,
        requestedById: doctor.userId, requestedAt: new Date(timestamp),
      } });
    }
    const summary = await dashboardSummary(access, { branchId: branch.id, date: targetDate });
    assert.equal(summary.counts.labOrdersToday, 2);
    assert.equal(summary.counts.appointments, 101);
    assert.equal(summary.appointments.length, 10);
    const all = await dashboardSummary(access, { date: targetDate });
    const scoped = await dashboardSummary(access, { branchId: branch.id, date: targetDate });
    assert.deepEqual(scoped.branchOverview, all.branchOverview, "central network overview must not change with the KPI scope");
  } finally {
    await prisma.labOrder.deleteMany({ where: { patientId: patient.id } });
    await prisma.appointment.deleteMany({ where: { patientId: patient.id } });
    await prisma.branchPatient.deleteMany({ where: { patientId: patient.id } });
    await prisma.patient.delete({ where: { id: patient.id } });
  }
});

test("persistent dashboard summarizes saved records with permission and branch isolation", async () => {
  const [b1, b2, adminRole, receptionistRole, doctor1, doctor2] = await Promise.all([
    prisma.branch.findUniqueOrThrow({ where: { code: "B1" } }),
    prisma.branch.findUniqueOrThrow({ where: { code: "B2" } }),
    prisma.role.findUniqueOrThrow({ where: { code: "SUPER_ADMIN" } }),
    prisma.role.findUniqueOrThrow({ where: { code: "RECEPTIONIST" } }),
    prisma.staffProfile.findFirstOrThrow({ where: { branch: { code: "B1" }, user: { role: { code: "DENTIST" } } } }),
    prisma.staffProfile.findFirstOrThrow({ where: { branch: { code: "B2" }, user: { role: { code: "DENTIST" } } } }),
  ]);
  const users: string[] = [], patients: string[] = [], appointments: string[] = [], visits: string[] = [], invoices: string[] = [], payments: string[] = [];
  try {
    for (const [roleId, branchId] of [[adminRole.id, null], [receptionistRole.id, b1.id]] as const) {
      const id = randomUUID(); users.push(id);
      await prisma.user.create({ data: { id, name: "Synthetic dashboard user", email: `${id}@example.invalid`, roleId, branchId, accounts: { create: { id: randomUUID(), providerId: "credential", accountId: id, password: await hashPassword(password) } } } });
    }
    const [adminHeaders, receptionistHeaders] = await Promise.all(users.map((id) => signIn(`${id}@example.invalid`)));
    const baselineResponse = await dashboardRoute(request(`/api/dashboard?date=${date}&branchId=${b1.id}`, adminHeaders));
    assert.equal(baselineResponse.status, 200);
    const baseline = await baselineResponse.json() as { counts: { patients: number }; finance: { outstandingPaisa: string } };

    for (const [branch, doctor] of [[b1, doctor1], [b2, doctor2]] as const) {
      const patient = await prisma.patient.create({ data: { patientNumber: `SYN-DASH-${randomUUID().slice(0, 8)}`, name: `Synthetic dashboard patient ${branch.code}` } });
      patients.push(patient.id);
      await prisma.branchPatient.create({ data: { branchId: branch.id, patientId: patient.id } });
      const appointment = await prisma.appointment.create({ data: { branchId: branch.id, patientId: patient.id, doctorId: doctor.id, date: new Date(`${date}T00:00:00Z`), startTime: new Date("1970-01-01T10:00:00Z"), endTime: new Date("1970-01-01T10:30:00Z"), status: "CONFIRMED" } });
      appointments.push(appointment.id);
      if (branch.id === b1.id) {
        const visit = await prisma.visit.create({ data: { branchId: branch.id, patientId: patient.id, doctorId: doctor.id, appointmentId: appointment.id, visitDate: new Date(`${date}T00:00:00Z`), completedAt: new Date(`${date}T05:00:00Z`) } });
        visits.push(visit.id);
        const invoice = await prisma.invoice.create({ data: { reference: `SYN-DASH-INV-${randomUUID()}`, idempotencyKey: randomUUID(), branchId: branch.id, patientId: patient.id, visitId: visit.id, createdById: users[0], invoiceDate: new Date(`${date}T00:00:00Z`), status: "ISSUED", subtotalPaisa: BigInt(100_000), totalPaisa: BigInt(100_000) } });
        invoices.push(invoice.id);
        const payment = await prisma.payment.create({ data: { reference: `SYN-DASH-PAY-${randomUUID()}`, idempotencyKey: randomUUID(), branchId: branch.id, patientId: patient.id, receivedById: users[0], paidDate: new Date(`${date}T00:00:00Z`), method: "Cash", amountPaisa: BigInt(40_000) } });
        payments.push(payment.id);
        await prisma.paymentAllocation.create({ data: { branchId: branch.id, patientId: patient.id, paymentId: payment.id, invoiceId: invoice.id, amountPaisa: BigInt(40_000) } });
      }
    }

    assert.equal((await dashboardRoute(request(`/api/dashboard?date=${date}`))).status, 401);
    assert.equal((await dashboardRoute(request(`/api/dashboard?date=${date}&branchId=${b2.id}`, receptionistHeaders))).status, 403);
    assert.equal((await dashboardRoute(request("/api/dashboard?date=not-a-date", adminHeaders))).status, 400);

    const branchResponse = await dashboardRoute(request(`/api/dashboard?date=${date}&branchId=${b1.id}`, adminHeaders));
    assert.equal(branchResponse.status, 200, await branchResponse.clone().text());
    const branch = await branchResponse.json() as { counts: { patients: number; appointments: number; pendingAppointments: number; completedVisits: number; labOrdersToday: number }; finance: { collectedTodayPaisa: string; dentalCollectedPaisa: string; labCollectedPaisa: string; combinedCollectedPaisa: string; outstandingPaisa: string }; appointments: { patientName: string; branchName: string }[]; branchOverview: { id: string }[] };
    assert.equal(branch.counts.patients, baseline.counts.patients + 1);
    assert.equal(branch.counts.appointments, 1);
    assert.equal(branch.counts.pendingAppointments, 1);
    assert.equal(branch.counts.completedVisits, 1);
    assert.equal(branch.finance.collectedTodayPaisa, "40000");
    assert.equal(branch.finance.dentalCollectedPaisa, "40000");
    assert.equal(branch.finance.labCollectedPaisa, "0");
    assert.equal(branch.finance.combinedCollectedPaisa, "0");
    assert.equal(branch.counts.labOrdersToday, 0);
    assert.equal(branch.branchOverview.length, 5);
    assert.ok(!branch.branchOverview.some((item) => item.id === b1.id));
    assert.equal(BigInt(branch.finance.outstandingPaisa), BigInt(baseline.finance.outstandingPaisa) + BigInt(60_000));
    assert.deepEqual(branch.appointments.map((item) => item.patientName), ["Synthetic dashboard patient B1"]);

    const centralResponse = await dashboardRoute(request(`/api/dashboard?date=${date}`, adminHeaders));
    const central = await centralResponse.json() as { counts: { appointments: number }; appointments: { patientName: string }[] };
    assert.equal(central.counts.appointments, 2);
    assert.deepEqual(new Set(central.appointments.map((item) => item.patientName)), new Set(["Synthetic dashboard patient B1", "Synthetic dashboard patient B2"]));

    const receptionistResponse = await dashboardRoute(request(`/api/dashboard?date=${date}`, receptionistHeaders));
    const receptionist = await receptionistResponse.json() as { scope: { branchId: string }; finance: { collectedTodayPaisa: string }; appointments: { branchName: string }[]; branchOverview: { id: string }[] };
    assert.equal(receptionist.scope.branchId, b1.id);
    assert.equal(receptionist.finance.collectedTodayPaisa, "40000");
    assert.ok(receptionist.appointments.every((item) => item.branchName === b1.name));
    assert.deepEqual(receptionist.branchOverview.map((item) => item.id), [b1.id]);
  } finally {
    await prisma.paymentAllocation.deleteMany({ where: { paymentId: { in: payments } } });
    await prisma.payment.deleteMany({ where: { id: { in: payments } } });
    await prisma.invoice.deleteMany({ where: { id: { in: invoices } } });
    await prisma.visit.deleteMany({ where: { id: { in: visits } } });
    await prisma.appointment.deleteMany({ where: { id: { in: appointments } } });
    await prisma.branchPatient.deleteMany({ where: { patientId: { in: patients } } });
    await prisma.patient.deleteMany({ where: { id: { in: patients } } });
    await prisma.session.deleteMany({ where: { userId: { in: users } } });
    await prisma.account.deleteMany({ where: { userId: { in: users } } });
    await prisma.user.deleteMany({ where: { id: { in: users } } });
  }
});
