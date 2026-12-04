import { promises as fs } from "node:fs";
import { randomUUID } from "node:crypto";
import { nepalToday } from "@/lib/dates";
import { prisma } from "@/server/db/prisma";
import path from "node:path";

export type DispenseMedicine = {
  id?: string;
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions?: string | null;
  quantity?: number;
};

export type PrescriptionDispenseItem = {
  id: string;
  prescriptionId: string;
  visitId: string;
  patientId: string;
  patientNumber: string;
  patientName: string;
  phone: string | null;
  age: number | null;
  gender: string | null;
  branchId: string;
  branchName: string;
  doctorId: string;
  doctorName: string;
  createdAt: string;
  cardPhotoUrl?: string | null;
  cardPhotoName?: string | null;
  cardPhotoCaption?: string | null;
  medicines: DispenseMedicine[];
  clinicalNotes?: string | null;
  status: "PENDING_DISPENSE" | "DISPENSED" | "CANCELLED";
  dispensedAt?: string | null;
  dispensedBy?: string | null;
  dispensingNotes?: string | null;
};

export type CreateDispenseInput = {
  prescriptionId?: string;
  visitId?: string;
  patientId: string;
  patientNumber: string;
  patientName: string;
  phone?: string | null;
  age?: number | null;
  gender?: string | null;
  branchId?: string;
  branchName?: string;
  doctorId: string;
  doctorName: string;
  cardPhotoUrl?: string | null;
  cardPhotoName?: string | null;
  cardPhotoCaption?: string | null;
  medicines: DispenseMedicine[];
  clinicalNotes?: string | null;
};

// Read historical file entries until they are updated in the saved ledger.
async function legacyRecords(): Promise<PrescriptionDispenseItem[]> {
  try {
    return JSON.parse(await fs.readFile(path.join(process.cwd(), "private/prescriptions-dispense.json"), "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}
export async function listDispenseItems(branchId?: string | null, status?: "ALL" | "PENDING_DISPENSE" | "DISPENSED") {
  const rows = await prisma.dispenseRecord.findMany({ where: { branchId: branchId || undefined } });
  const records = new Map((await legacyRecords()).filter(row => !branchId || row.branchId === branchId).map(row => [row.id, row]));
  for (const row of rows) records.set(row.id, row.data as unknown as PrescriptionDispenseItem);
  return [...records.values()].filter(row => !status || status === "ALL" || status === row.status).sort((a,b) => b.createdAt.localeCompare(a.createdAt));
}
export async function createDispenseItem(input: CreateDispenseInput, authorId: string): Promise<PrescriptionDispenseItem> {
  const id = randomUUID();
  const prescriptionId = input.prescriptionId || id;
  const visitId = input.visitId;
  if (!visitId) throw new Error("A saved visit is required.");
  const newItem: PrescriptionDispenseItem = {
    id,
    prescriptionId,
    visitId,
    patientId: input.patientId,
    patientNumber: input.patientNumber,
    patientName: input.patientName,
    phone: input.phone ?? null,
    age: input.age ?? null,
    gender: input.gender ?? null,
    branchId: input.branchId || "branch-butwal",
    branchName: input.branchName || "Butwal Head Office",
    doctorId: input.doctorId,
    doctorName: input.doctorName,
    createdAt: new Date().toISOString(),
    cardPhotoUrl: input.cardPhotoUrl ?? null,
    cardPhotoName: input.cardPhotoName ?? `Treatment_Card_${input.patientNumber.replace(/\//g, "-")}.jpg`,
    cardPhotoCaption: input.cardPhotoCaption ?? "Physical OPD Treatment Card completed by Doctor",
    medicines: input.medicines.map((m) => ({
      ...m,
      quantity: m.quantity || calculateDefaultQuantity(m.frequency, m.duration),
    })),
    clinicalNotes: input.clinicalNotes ?? null,
    status: "PENDING_DISPENSE",
  };

  return prisma.$transaction(async tx => {
    // Serialize submissions for one visit so a retried photo cannot create two handoffs.
    await tx.$queryRaw`SELECT id FROM "Visit" WHERE id = ${visitId} FOR UPDATE`;
    if (input.cardPhotoUrl) {
      const existing = await tx.dispenseRecord.findMany({
        where: { branchId: newItem.branchId, data: { path: ["visitId"], equals: visitId } },
      });
      const duplicate = existing.map(row => row.data as unknown as PrescriptionDispenseItem)
        .find(row => row.cardPhotoUrl === input.cardPhotoUrl && (row.clinicalNotes ?? "") === (input.clinicalNotes ?? "") && (input.medicines.length === 0 || JSON.stringify(row.medicines) === JSON.stringify(newItem.medicines)));
      if (duplicate) return duplicate;
    }
    if (input.medicines.length) {
      const prescription = await tx.prescription.create({ data: {
        visitId, patientId: input.patientId, branchId: newItem.branchId, doctorId: input.doctorId, authorId,
        date: new Date(nepalToday() + "T00:00:00Z"), notes: input.clinicalNotes,
        medicines: { create: input.medicines.map(({ name, dosage, frequency, duration, instructions }) => ({ name, dosage, frequency, duration, instructions })) },
      } });
      newItem.prescriptionId = prescription.id;
    }
    await tx.dispenseRecord.create({ data: { id, branchId: newItem.branchId, data: JSON.parse(JSON.stringify(newItem)) } });
    const visit = await tx.visit.update({
      where: { id: visitId }, data: { completedAt: new Date() },
      select: { appointmentId: true },
    });
    if (visit.appointmentId) {
      await tx.appointment.updateMany({
        where: { id: visit.appointmentId, status: { in: ["CONFIRMED", "CHECKED_IN", "IN_TREATMENT"] } },
        data: { status: "COMPLETED" },
      });
    }
    await tx.auditEvent.create({data:{actorId:authorId,branchId:newItem.branchId,action:"dispense.submitted",subject:"dispense",subjectId:id}});
    await tx.auditEvent.create({data:{actorId:authorId,branchId:newItem.branchId,action:"visit.completed",subject:"visit",subjectId:visitId}});
    return newItem;
  });
}

export async function markItemDispensed(
  id: string,
  dispensedBy: string,
  dispensingNotes?: string
): Promise<PrescriptionDispenseItem | null> {
  const current = (await listDispenseItems()).find(row => row.id === id);
  if (!current) return null;
  if (current.status === "DISPENSED") return current;
  const updatedItem: PrescriptionDispenseItem = {
    ...current,
    status: "DISPENSED",
    dispensedAt: new Date().toISOString(),
    dispensedBy,
    dispensingNotes: dispensingNotes || null,
  };

  await prisma.dispenseRecord.upsert({ where: { id }, create: { id, branchId: current.branchId, data: JSON.parse(JSON.stringify(updatedItem)) }, update: { data: JSON.parse(JSON.stringify(updatedItem)) } });
  return updatedItem;
}

export async function updateDispenseMedicines(
  id: string,
  medicines: DispenseMedicine[],
  editorId: string
): Promise<PrescriptionDispenseItem | null> {
  const current = (await listDispenseItems()).find((row) => row.id === id);
  if (!current) return null;
  const updatedItem: PrescriptionDispenseItem = {
    ...current,
    medicines: medicines.map((m) => ({
      ...m,
      quantity: m.quantity || calculateDefaultQuantity(m.frequency, m.duration),
    })),
  };

  await prisma.dispenseRecord.upsert({
    where: { id },
    create: { id, branchId: current.branchId, data: JSON.parse(JSON.stringify(updatedItem)) },
    update: { data: JSON.parse(JSON.stringify(updatedItem)) },
  });
  await prisma.auditEvent.create({
    data: {
      actorId: editorId,
      branchId: current.branchId,
      action: "dispense.medicines_updated",
      subject: "dispense",
      subjectId: id,
    },
  });
  return updatedItem;
}

function calculateDefaultQuantity(frequency: string, durationStr: string): number {
  // Estimate total dose: e.g. TDS (3/day) x 5 days = 15
  let timesPerDay = 1;
  const f = frequency.toLowerCase();
  if (f.includes("tds") || f.includes("1-1-1") || f.includes("thrice")) timesPerDay = 3;
  else if (f.includes("bd") || f.includes("1-0-1") || f.includes("twice")) timesPerDay = 2;
  else if (f.includes("qds") || f.includes("1-1-1-1") || f.includes("4 times")) timesPerDay = 4;
  else if (f.includes("sos") || f.includes("prn")) timesPerDay = 2;

  let days = 5;
  const num = parseInt(durationStr, 10);
  if (!isNaN(num) && num > 0) days = num;

  return timesPerDay * days;
}
