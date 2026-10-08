import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { hashPassword } from "better-auth/crypto";
import { auth } from "../../src/server/auth/auth";
import { prisma } from "../../src/server/db/prisma";
import { GET as reportRoute } from "../../src/app/api/reports/route";
import { GET as auditRoute } from "../../src/app/api/audit-events/route";

const baseURL: string = process.env.BETTER_AUTH_URL ?? "";
if (!baseURL) throw new Error("BETTER_AUTH_URL is required.");
const password = "SyntheticReports!123456789";
async function signIn(email: string) {
  const response = await auth.handler(new Request(`${baseURL}/api/auth/sign-in/email`, { method: "POST", headers: { "content-type": "application/json", origin: baseURL }, body: JSON.stringify({ email, password }) }));
  assert.equal(response.status, 200, await response.clone().text());
  return new Headers({ cookie: response.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ") });
}
const get = (path: string, headers = new Headers()) => new Request(`${baseURL}${path}`, { headers });

test("operational reports and audit views aggregate persisted records with branch isolation", async () => {
  const [b1, b2, adminRole, cashierRole, receptionistRole, doctor1, doctor2, service] = await Promise.all([
    prisma.branch.findUniqueOrThrow({ where: { code: "B1" } }), prisma.branch.findUniqueOrThrow({ where: { code: "B2" } }),
    prisma.role.findUniqueOrThrow({ where: { code: "SUPER_ADMIN" } }), prisma.role.findUniqueOrThrow({ where: { code: "CASHIER" } }), prisma.role.findUniqueOrThrow({ where: { code: "RECEPTIONIST" } }),
    prisma.staffProfile.findFirstOrThrow({ where: { branch: { code: "B1" }, user: { role: { code: "DENTIST" } } } }),
    prisma.staffProfile.findFirstOrThrow({ where: { branch: { code: "B2" }, user: { role: { code: "DENTIST" } } } }),
    prisma.service.findFirstOrThrow({ where: { active: true } }),
  ]);
  const users: string[] = [], patients: string[] = [], appointments: string[] = [], visits: string[] = [], plans: string[] = [], items: string[] = [], invoices: string[] = [], payments: string[] = [], auditIds: string[] = [];
  try {
    for (const [roleId, branchId] of [[adminRole.id, null], [cashierRole.id, b1.id], [receptionistRole.id, b1.id]] as const) {
      const id = randomUUID(); users.push(id);
      await prisma.user.create({ data: { id, name: "Synthetic report user", email: `${id}@example.invalid`, roleId, branchId, accounts: { create: { id: randomUUID(), providerId: "credential", accountId: id, password: await hashPassword(password) } } } });
    }
    const [admin, cashier, receptionist] = await Promise.all(users.map((id) => signIn(`${id}@example.invalid`)));
    for (const [branch, doctor] of [[b1, doctor1], [b2, doctor2]] as const) {
      const patient = await prisma.patient.create({ data: { patientNumber: `SYN-RPT-${randomUUID().slice(0, 8)}`, name: `Synthetic report patient ${branch.code}` } }); patients.push(patient.id);
      await prisma.branchPatient.create({ data: { branchId: branch.id, patientId: patient.id, registeredAt: new Date("2037-01-10T08:00:00Z") } });
      const appointment = await prisma.appointment.create({ data: { branchId: branch.id, patientId: patient.id, doctorId: doctor.id, date: new Date("2037-01-12T00:00:00Z"), startTime: new Date("1970-01-01T09:00:00Z"), endTime: new Date("1970-01-01T09:30:00Z"), status: branch.id === b1.id ? "COMPLETED" : "CANCELLED" } }); appointments.push(appointment.id);
      const visit = await prisma.visit.create({ data: { branchId: branch.id, patientId: patient.id, doctorId: doctor.id, appointmentId: appointment.id, visitDate: new Date("2037-01-12T00:00:00Z"), startedAt: new Date("2037-01-12T03:15:00Z"), completedAt: new Date("2037-01-12T03:45:00Z") } }); visits.push(visit.id);
      const authorId = users[branch.id === b1.id ? 1 : 0];
      const plan = await prisma.treatmentPlan.create({ data: { branchId: branch.id, patientId: patient.id, doctorId: doctor.id, visitId: visit.id, authorId, status: "COMPLETED" } }); plans.push(plan.id);
      const item = await prisma.treatmentItem.create({ data: { planId: plan.id, serviceId: service.id, authorId, procedure: "Synthetic report procedure", estimatedCostPaisa: BigInt(100_000), status: "COMPLETED", dateProposed: new Date("2037-01-12T00:00:00Z"), dateCompleted: new Date("2037-01-12T00:00:00Z") } }); items.push(item.id);
      const invoice = await prisma.invoice.create({ data: { reference: `SYN-RPT-INV-${randomUUID()}`, idempotencyKey: randomUUID(), branchId: branch.id, patientId: patient.id, visitId: visit.id, createdById: authorId, invoiceDate: new Date("2037-01-13T00:00:00Z"), status: "ISSUED", subtotalPaisa: BigInt(100_000), totalPaisa: BigInt(100_000) } }); invoices.push(invoice.id);
      const payment = await prisma.payment.create({ data: { reference: `SYN-RPT-PAY-${randomUUID()}`, idempotencyKey: randomUUID(), branchId: branch.id, patientId: patient.id, receivedById: authorId, paidDate: new Date("2037-01-14T00:00:00Z"), method: "Cash", amountPaisa: BigInt(40_000) } }); payments.push(payment.id);
      await prisma.paymentAllocation.create({ data: { paymentId: payment.id, invoiceId: invoice.id, branchId: branch.id, patientId: patient.id, amountPaisa: BigInt(40_000) } });
      const audit = await prisma.auditEvent.create({ data: { actorId: authorId, branchId: branch.id, action: "report.fixture_created", subject: "patient", subjectId: patient.id, createdAt: new Date("2037-01-15T00:00:00Z") } }); auditIds.push(audit.id);
    }

    assert.equal((await reportRoute(get("/api/reports?from=2037-01-01&to=2037-01-31"))).status, 401);
    assert.equal((await reportRoute(get("/api/reports?from=2037-01-01&to=2037-01-31", receptionist))).status, 403);
    assert.equal((await reportRoute(get(`/api/reports?from=2037-01-01&to=2037-01-31&branchId=${b2.id}`, cashier))).status, 403);
    const branchResponse = await reportRoute(get("/api/reports?from=2037-01-01&to=2037-01-31", cashier));
    assert.equal(branchResponse.status, 200, await branchResponse.clone().text());
    const branch = await branchResponse.json() as { patients: { branchId: string }[]; doctors: { id: string; proceduresPerformed: number }[]; branches: { id: string; patientCount: number }[]; appointments: { booked: number; completed: number; cancelled: number; completedVisits: number }; finance: { invoicedPaisa: string; collectedPaisa: string; outstandingPaisa: string } };
    assert.ok(branch.patients.length === 1 && branch.patients[0].branchId === b1.id);
    assert.equal(branch.branches.find((row) => row.id === b1.id)?.patientCount, 1);
    assert.equal(branch.doctors.find((row) => row.id === doctor1.id)?.proceduresPerformed, 1);
    assert.deepEqual(branch.appointments, { booked: 1, completed: 1, cancelled: 0, noShow: 0, completedVisits: 1 });
    assert.deepEqual(branch.finance, { invoicedPaisa: "100000", collectedPaisa: "40000", outstandingPaisa: "60000", patients: [{ patientId: patients[0], patientNumber: (await prisma.patient.findUniqueOrThrow({ where: { id: patients[0] } })).patientNumber, name: "Synthetic report patient B1", outstandingPaisa: "60000" }] });
    const central = await reportRoute(get("/api/reports?from=2037-01-01&to=2037-01-31", admin));
    const all = await central.json() as { patients: unknown[]; branches: { id: string }[]; finance: { invoicedPaisa: string; collectedPaisa: string; outstandingPaisa: string } };
    assert.equal(all.patients.length, 2); assert.ok(all.branches.some((row) => row.id === b1.id) && all.branches.some((row) => row.id === b2.id));
    assert.equal(all.finance.invoicedPaisa, "200000"); assert.equal(all.finance.collectedPaisa, "80000"); assert.equal(all.finance.outstandingPaisa, "120000");
    const outside = await reportRoute(get("/api/reports?from=2036-01-01&to=2036-01-31", admin));
    assert.equal(((await outside.json()) as { patients: unknown[] }).patients.length, 0);
    assert.equal((await auditRoute(get("/api/audit-events?from=2037-01-01&to=2037-01-31", cashier))).status, 403);
    const audited = await auditRoute(get(`/api/audit-events?from=2037-01-01&to=2037-01-31&branchId=${b1.id}&action=fixture`, admin));
    const events = (await audited.json()) as { events: { branchId: string; action: string }[] };
    assert.equal(events.events.length, 1); assert.equal(events.events[0].branchId, b1.id); assert.equal(events.events[0].action, "report.fixture_created");
  } finally {
    await prisma.auditEvent.deleteMany({ where: { OR: [{ id: { in: auditIds } }, { actorId: { in: users } }, { subjectId: { in: patients } }] } });
    await prisma.paymentAllocation.deleteMany({ where: { paymentId: { in: payments } } }); await prisma.payment.deleteMany({ where: { id: { in: payments } } });
    await prisma.invoiceLine.deleteMany({ where: { invoiceId: { in: invoices } } }); await prisma.invoice.deleteMany({ where: { id: { in: invoices } } });
    await prisma.treatmentItem.deleteMany({ where: { id: { in: items } } }); await prisma.treatmentPlan.deleteMany({ where: { id: { in: plans } } });
    await prisma.visit.deleteMany({ where: { id: { in: visits } } }); await prisma.appointment.deleteMany({ where: { id: { in: appointments } } });
    await prisma.branchPatient.deleteMany({ where: { patientId: { in: patients } } }); await prisma.patient.deleteMany({ where: { id: { in: patients } } });
    await prisma.session.deleteMany({ where: { userId: { in: users } } }); await prisma.account.deleteMany({ where: { userId: { in: users } } }); await prisma.user.deleteMany({ where: { id: { in: users } } });
  }
});
