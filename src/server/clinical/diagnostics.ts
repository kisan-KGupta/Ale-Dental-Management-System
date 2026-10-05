import { z } from "zod";
import { AccessError, type AccessContext } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { privateClinicalStorage } from "@/server/clinical/private-storage";

export class DiagnosticError extends Error {
  constructor(message: string, public readonly status: 404 | 409 = 404) { super(message); }
}

const id = z.string().min(1).max(100);
export const visitQuery = z.object({ visitId: id }).strict();
export const createTestSchema = z.object({ visitId: id, name: z.string().trim().min(1).max(500), instructions: z.string().trim().max(4000).optional() }).strict();
export const testStatusSchema = z.object({ status: z.enum(["RESULT_PENDING", "CANCELLED"]) }).strict();
export const resultSchema = z.object({ summary: z.string().trim().min(1).max(10000) }).strict();
export const documentSchema = z.object({ visitId: id, name: z.string().trim().min(1).max(500), type: z.string().trim().min(1).max(100), notes: z.string().trim().max(4000).optional() }).strict();

export async function permittedClinicalVisit(access: AccessContext, visitId: string) {
  const visit = await prisma.visit.findUnique({ where: { id: visitId }, select: { id: true, branchId: true, patientId: true, doctorId: true } });
  if (!visit) throw new DiagnosticError("Visit not found.");
  if (!access.isCentral && access.branchId !== visit.branchId) throw new AccessError(403, "This branch is outside your access.");
  return visit;
}

const testInclude = { author: { select: { name: true } }, result: { include: { author: { select: { name: true } } } } } as const;

export async function readTests(access: AccessContext, visitId: string) {
  const visit = await permittedClinicalVisit(access, visitId);
  const rows = await prisma.testRequest.findMany({ where: { branchId: visit.branchId, patientId: visit.patientId }, include: testInclude, orderBy: { requestedAt: "desc" }, take: 100 });
  return { requests: rows.filter((row) => row.visitId === visitId), history: rows.filter((row) => row.visitId !== visitId) };
}

export async function createTest(access: AccessContext, input: z.infer<typeof createTestSchema>) {
  const visit = await permittedClinicalVisit(access, input.visitId);
  return prisma.$transaction(async (tx) => {
    const row = await tx.testRequest.create({ data: { visitId: visit.id, branchId: visit.branchId, patientId: visit.patientId, doctorId: visit.doctorId, authorId: access.userId, name: input.name, instructions: input.instructions || null }, include: testInclude });
    await tx.auditEvent.create({ data: { actorId: access.userId, branchId: visit.branchId, action: "test_request.created", subject: "test_request", subjectId: row.id } });
    return row;
  });
}

async function permittedRequest(access: AccessContext, requestId: string) {
  const row = await prisma.testRequest.findUnique({ where: { id: requestId }, select: { id: true, branchId: true, status: true } });
  if (!row) throw new DiagnosticError("Test request not found.");
  if (!access.isCentral && access.branchId !== row.branchId) throw new AccessError(403, "This branch is outside your access.");
  return row;
}

export async function updateTest(access: AccessContext, requestId: string, status: "RESULT_PENDING" | "CANCELLED") {
  const current = await permittedRequest(access, requestId);
  if (current.status !== "REQUESTED" && !(current.status === "RESULT_PENDING" && status === "CANCELLED")) throw new DiagnosticError("This test request cannot change to that status.", 409);
  return prisma.$transaction(async (tx) => {
    const changed = await tx.testRequest.updateMany({ where: { id: requestId, branchId: current.branchId, status: current.status }, data: { status } });
    if (changed.count !== 1) throw new DiagnosticError("Test request changed. Refresh and try again.", 409);
    await tx.auditEvent.create({ data: { actorId: access.userId, branchId: current.branchId, action: "test_request.status_changed", subject: "test_request", subjectId: requestId } });
    return tx.testRequest.findUniqueOrThrow({ where: { id: requestId }, include: testInclude });
  });
}

export async function recordResult(access: AccessContext, requestId: string, summary: string) {
  const current = await permittedRequest(access, requestId);
  if (current.status !== "REQUESTED" && current.status !== "RESULT_PENDING") throw new DiagnosticError("This request cannot receive a result.", 409);
  return prisma.$transaction(async (tx) => {
    const changed = await tx.testRequest.updateMany({ where: { id: requestId, branchId: current.branchId, status: current.status }, data: { status: "REVIEWED" } });
    if (changed.count !== 1) throw new DiagnosticError("Test request changed. Refresh and try again.", 409);
    const result = await tx.testResult.create({ data: { testRequestId: requestId, authorId: access.userId, summary, reviewedAt: new Date() } });
    await tx.auditEvent.create({ data: { actorId: access.userId, branchId: current.branchId, action: "test_result.recorded", subject: "test_result", subjectId: result.id } });
    return tx.testRequest.findUniqueOrThrow({ where: { id: requestId }, include: testInclude });
  });
}

export async function readDocuments(access: AccessContext, visitId: string) {
  const visit = await permittedClinicalVisit(access, visitId);
  const rows = await prisma.document.findMany({ where: { branchId: visit.branchId, patientId: visit.patientId }, include: { author: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 100 });
  return { documents: rows.filter((row) => row.visitId === visitId), history: rows.filter((row) => row.visitId !== visitId), storageConfigured: privateClinicalStorage.configured };
}

export async function registerDocument(access: AccessContext, input: z.infer<typeof documentSchema>) {
  const visit = await permittedClinicalVisit(access, input.visitId);
  return prisma.$transaction(async (tx) => {
    const row = await tx.document.create({ data: { visitId: visit.id, branchId: visit.branchId, patientId: visit.patientId, authorId: access.userId, name: input.name, type: input.type, notes: input.notes || null, storageKey: null, mimeType: null }, include: { author: { select: { name: true } } } });
    await tx.auditEvent.create({ data: { actorId: access.userId, branchId: visit.branchId, action: "clinical_document.registered", subject: "clinical_document", subjectId: row.id } });
    return row;
  });
}
