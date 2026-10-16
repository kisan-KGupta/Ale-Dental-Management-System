import "dotenv/config";
import { prisma } from "../src/server/db/prisma";

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl || !["localhost", "127.0.0.1"].includes(new URL(databaseUrl).hostname)) throw new Error("Preview only runs against local PostgreSQL.");
  const [patients, explicitlySyntheticPatients, syntheticStaff, trainingStaff, branches, labTests, doctors, appointments, visits, invoices, auditEvents] = await Promise.all([
    prisma.patient.count(),
    prisma.patient.count({ where: { OR: [{ patientNumber: { startsWith: "SYN-" } }, { name: { startsWith: "Synthetic" } }] } }),
    prisma.user.count({ where: { email: { endsWith: "@example.invalid" } } }),
    prisma.user.count({ where: { isTraining: true } }),
    prisma.branch.groupBy({ by: ["publicListed"], _count: true }),
    prisma.labTest.count(), prisma.doctorDirectory.count(), prisma.appointment.count(), prisma.visit.count(), prisma.invoice.count(), prisma.auditEvent.count(),
  ]);
  console.info(JSON.stringify({
    clearlyIdentifiedSyntheticCandidates: { patients: explicitlySyntheticPatients, staffWithInvalidExampleEmail: syntheticStaff, trainingMarkedStaff: trainingStaff },
    realOrUncertainPatients: patients - explicitlySyntheticPatients,
    configuration: { branches, labTests, doctors },
    protectedHistory: { appointments, visits, invoices, auditEvents },
    nextAction: "Review individual candidates and dependencies with the clinic. This command deletes nothing. Do not remove uncertain records.",
  }, null, 2));
}

main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; }).finally(async () => prisma.$disconnect());
