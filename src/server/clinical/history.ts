import { type AccessContext } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { permittedClinicalVisit } from "@/server/clinical/diagnostics";
import { privateClinicalStorage } from "@/server/clinical/private-storage";

// The visit resolves the permitted branch and patient. Each section reads its
// authoritative record; no second copy of clinical facts is stored.
export async function readClinicalHistory(access: AccessContext, visitId: string) {
  const visit = await permittedClinicalVisit(access, visitId);
  const where = { branchId: visit.branchId, patientId: visit.patientId };
  const [visits, notes, plans, prescriptions, followUps, tests, documents] = await Promise.all([
    prisma.visit.findMany({ where, select: { id: true, visitDate: true, startedAt: true, completedAt: true, doctor: { select: { user: { select: { name: true } } } } }, orderBy: { visitDate: "desc" }, take: 100 }),
    prisma.clinicalNote.findMany({ where, select: { id: true, visitId: true, date: true, title: true, chiefComplaint: true, diagnosis: true, clinicalFindings: true, noteText: true, procedurePerformed: true, createdAt: true, author: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.treatmentPlan.findMany({ where, select: { id: true, visitId: true, status: true, createdAt: true, author: { select: { name: true } }, items: { select: { id: true, procedure: true, toothNumber: true, status: true, dateCompleted: true } } }, orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.prescription.findMany({ where, select: { id: true, visitId: true, date: true, notes: true, createdAt: true, author: { select: { name: true } }, medicines: { select: { name: true, dosage: true, frequency: true, duration: true, instructions: true } } }, orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.followUp.findMany({ where, select: { id: true, visitId: true, date: true, status: true, reason: true, instructions: true, createdAt: true, author: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.testRequest.findMany({ where, select: { id: true, visitId: true, name: true, instructions: true, status: true, requestedAt: true, author: { select: { name: true } }, result: { select: { summary: true, recordedAt: true, author: { select: { name: true } } } } }, orderBy: { requestedAt: "desc" }, take: 100 }),
    prisma.document.findMany({ where, select: { id: true, visitId: true, name: true, type: true, notes: true, createdAt: true, author: { select: { name: true } }, storageKey: true }, orderBy: { createdAt: "desc" }, take: 100 }),
  ]);
  return { patientId: visit.patientId, branchId: visit.branchId, visits, notes, plans, prescriptions, followUps, tests, documents, storageConfigured: privateClinicalStorage.configured };
}
