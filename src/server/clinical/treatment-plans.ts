import { z } from "zod";
import { Prisma, TreatmentItemStatus } from "@/generated/prisma/client";
import { nepalToday } from "@/lib/dates";
import { AccessError, type AccessContext } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";

export class TreatmentError extends Error {
  constructor(message: string, public readonly status: 404 | 409 = 404) { super(message); }
}

const id = z.string().min(1).max(100);
export const readTreatmentSchema = z.object({ visitId: id });
export const createPlanSchema = z.object({ visitId: id }).strict();
export const addItemSchema = z.object({
  serviceId: id,
  toothNumber: z.string().trim().max(50).optional(),
  notes: z.string().trim().max(2000).optional(),
}).strict();
export const updateStatusSchema = z.object({
  status: z.enum(["ACCEPTED", "COMPLETED", "DEFERRED"]),
}).strict();

const planSelect = {
  id: true, visitId: true, branchId: true, patientId: true, doctorId: true,
  authorId: true, status: true, createdAt: true, updatedAt: true,
  author: { select: { name: true } },
  doctor: { select: { user: { select: { name: true } } } },
  items: {
    select: {
      id: true, serviceId: true, procedure: true, toothNumber: true, notes: true,
      estimatedCostPaisa: true, status: true, dateProposed: true, dateCompleted: true,
      authorId: true, createdAt: true, updatedAt: true,
      author: { select: { name: true } },
    }, orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  },
} satisfies Prisma.TreatmentPlanSelect;

type PlanRow = Prisma.TreatmentPlanGetPayload<{ select: typeof planSelect }>;
function serializePlan(row: PlanRow) {
  return {
    id: row.id, visitId: row.visitId, branchId: row.branchId, patientId: row.patientId,
    doctorId: row.doctorId, doctorName: row.doctor.user.name,
    authorId: row.authorId, authorName: row.author.name, status: row.status,
    createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(),
    items: row.items.map((item) => ({
      ...item, estimatedCostPaisa: item.estimatedCostPaisa.toString(),
      dateProposed: item.dateProposed.toISOString().slice(0, 10),
      dateCompleted: item.dateCompleted?.toISOString().slice(0, 10) ?? null,
      createdAt: item.createdAt.toISOString(), updatedAt: item.updatedAt.toISOString(),
      authorName: item.author.name, author: undefined,
    })),
  };
}

function assertBranch(access: AccessContext, branchId: string) {
  if (!access.isCentral && access.branchId !== branchId) {
    throw new AccessError(403, "This branch is outside your access.");
  }
}

async function permittedVisit(access: AccessContext, visitId: string) {
  const visit = await prisma.visit.findUnique({
    where: { id: visitId }, select: { id: true, branchId: true, patientId: true, doctorId: true },
  });
  if (!visit) throw new TreatmentError("Visit not found.");
  assertBranch(access, visit.branchId);
  return visit;
}

async function permittedPlan(access: AccessContext, planId: string) {
  const plan = await prisma.treatmentPlan.findUnique({
    where: { id: planId }, select: { id: true, visitId: true, branchId: true, patientId: true, status: true },
  });
  if (!plan) throw new TreatmentError("Treatment plan not found.");
  assertBranch(access, plan.branchId);
  return plan;
}

export async function readTreatmentPlans(access: AccessContext, visitId: string) {
  const visit = await permittedVisit(access, visitId);
  const [plans, services] = await Promise.all([
    prisma.treatmentPlan.findMany({
      where: { branchId: visit.branchId, patientId: visit.patientId },
      select: planSelect, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 50,
    }),
    prisma.branchPrice.findMany({
      where: { branchId: visit.branchId, service: { active: true } },
      select: { serviceId: true, amountPaisa: true, service: { select: { name: true, code: true } } },
      orderBy: { service: { name: "asc" } },
    }),
  ]);
  return {
    plans: plans.filter((plan) => plan.visitId === visitId).map(serializePlan),
    history: plans.filter((plan) => plan.visitId !== visitId).map(serializePlan),
    services: services.map((price) => ({ id: price.serviceId, code: price.service.code, name: price.service.name, estimatedCostPaisa: price.amountPaisa.toString() })),
  };
}

export async function createTreatmentPlan(access: AccessContext, visitId: string) {
  const visit = await permittedVisit(access, visitId);
  const row = await prisma.$transaction(async (tx) => {
    const plan = await tx.treatmentPlan.create({
      data: { visitId: visit.id, branchId: visit.branchId, patientId: visit.patientId, doctorId: visit.doctorId, authorId: access.userId },
      select: planSelect,
    });
    await tx.auditEvent.create({ data: {
      actorId: access.userId, branchId: visit.branchId, action: "treatment_plan.created",
      subject: "treatment_plan", subjectId: plan.id,
    } });
    return plan;
  });
  return serializePlan(row);
}

export async function addTreatmentItem(access: AccessContext, planId: string, input: z.infer<typeof addItemSchema>) {
  const plan = await permittedPlan(access, planId);
  try {
    const row = await prisma.$transaction(async (tx) => {
      const current = await tx.treatmentPlan.findUnique({ where: { id: plan.id }, select: { status: true, branchId: true } });
      if (!current || current.branchId !== plan.branchId || !["PROPOSED", "ACCEPTED"].includes(current.status)) {
        throw new TreatmentError("This plan cannot accept another procedure.", 409);
      }
      const price = await tx.branchPrice.findUnique({
        where: { branchId_serviceId: { branchId: plan.branchId, serviceId: input.serviceId } },
        select: { amountPaisa: true, service: { select: { active: true, name: true } } },
      });
      if (!price?.service.active) throw new TreatmentError("This procedure is unavailable at the visit branch.", 409);
      const item = await tx.treatmentItem.create({ data: {
        planId: plan.id, serviceId: input.serviceId, authorId: access.userId,
        procedure: price.service.name, estimatedCostPaisa: price.amountPaisa,
        toothNumber: input.toothNumber || null, notes: input.notes || null,
        dateProposed: new Date(`${nepalToday()}T00:00:00.000Z`),
      } });
      await tx.auditEvent.create({ data: {
        actorId: access.userId, branchId: plan.branchId, action: "treatment_item.created",
        subject: "treatment_item", subjectId: item.id,
      } });
      return tx.treatmentPlan.findUniqueOrThrow({ where: { id: plan.id }, select: planSelect });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return serializePlan(row);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") throw new TreatmentError("The plan changed. Refresh and try again.", 409);
    throw error;
  }
}

const allowed: Record<TreatmentItemStatus, readonly TreatmentItemStatus[]> = {
  PROPOSED: ["ACCEPTED", "DEFERRED"],
  ACCEPTED: ["COMPLETED", "DEFERRED"],
  COMPLETED: [], DEFERRED: [],
};

export async function updatePlanStatus(access: AccessContext, planId: string, status: "ACCEPTED" | "COMPLETED" | "DEFERRED") {
  const plan = await permittedPlan(access, planId);
  try {
    const row = await prisma.$transaction(async (tx) => {
      const current = await tx.treatmentPlan.findUniqueOrThrow({ where: { id: plan.id }, include: { items: { select: { status: true } } } });
      if (!allowed[current.status].includes(status)) throw new TreatmentError("Invalid treatment plan status change.", 409);
      if (status === "COMPLETED" && (!current.items.length || current.items.some((item) => item.status !== "COMPLETED"))) {
        throw new TreatmentError("Complete every procedure before completing the plan.", 409);
      }
      if (status === "DEFERRED" && current.items.some((item) => item.status === "COMPLETED")) {
        throw new TreatmentError("A plan with completed procedures cannot be deferred.", 409);
      }
      const changed = await tx.treatmentPlan.updateMany({ where: { id: plan.id, status: current.status }, data: { status } });
      if (changed.count !== 1) throw new TreatmentError("The plan changed. Refresh and try again.", 409);
      await tx.auditEvent.create({ data: {
        actorId: access.userId, branchId: plan.branchId, action: "treatment_plan.status_changed",
        subject: "treatment_plan", subjectId: plan.id,
      } });
      return tx.treatmentPlan.findUniqueOrThrow({ where: { id: plan.id }, select: planSelect });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return serializePlan(row);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") throw new TreatmentError("The plan changed. Refresh and try again.", 409);
    throw error;
  }
}

export async function updateItemStatus(access: AccessContext, itemId: string, status: "ACCEPTED" | "COMPLETED" | "DEFERRED") {
  const item = await prisma.treatmentItem.findUnique({ where: { id: itemId }, select: { id: true, planId: true } });
  if (!item) throw new TreatmentError("Procedure not found.");
  const plan = await permittedPlan(access, item.planId);
  try {
    const row = await prisma.$transaction(async (tx) => {
      const currentPlan = await tx.treatmentPlan.findUniqueOrThrow({ where: { id: plan.id }, select: { status: true } });
      if (!["PROPOSED", "ACCEPTED"].includes(currentPlan.status)) throw new TreatmentError("This plan cannot change procedures.", 409);
      const current = await tx.treatmentItem.findUniqueOrThrow({ where: { id: item.id }, select: { status: true } });
      if (!allowed[current.status].includes(status)) throw new TreatmentError("Invalid procedure status change.", 409);
      if (status === "COMPLETED" && currentPlan.status !== "ACCEPTED") throw new TreatmentError("Accept the plan before completing a procedure.", 409);
      const changed = await tx.treatmentItem.updateMany({
        where: { id: item.id, planId: plan.id, status: current.status },
        data: { status, dateCompleted: status === "COMPLETED" ? new Date(`${nepalToday()}T00:00:00.000Z`) : null },
      });
      if (changed.count !== 1) throw new TreatmentError("The procedure changed. Refresh and try again.", 409);
      await tx.auditEvent.create({ data: {
        actorId: access.userId, branchId: plan.branchId, action: "treatment_item.status_changed",
        subject: "treatment_item", subjectId: item.id,
      } });
      return tx.treatmentPlan.findUniqueOrThrow({ where: { id: plan.id }, select: planSelect });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return serializePlan(row);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") throw new TreatmentError("The plan changed. Refresh and try again.", 409);
    throw error;
  }
}
