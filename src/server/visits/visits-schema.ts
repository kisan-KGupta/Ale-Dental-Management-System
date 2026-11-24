import { z } from "zod";

const idSchema = z.string().min(1).max(100);
const dateSchema = z.iso.date();

export const createVisitSchema = z.union([
  z.object({ appointmentId: idSchema }),
  z.object({
    patientId: idSchema,
    doctorId: idSchema,
    branchId: idSchema.optional(),
    visitDate: dateSchema.optional(),
  }),
]);

export const listVisitsSchema = z.object({
  branchId: idSchema.optional(),
  patientId: idSchema.optional(),
  doctorId: idSchema.optional(),
  date: dateSchema.optional(),
});

export const updateVisitSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start") }),
  z.object({ action: z.literal("complete") }),
  z.object({
    action: z.literal("transfer"),
    targetDoctorId: idSchema,
    notes: z.string().trim().max(1000).optional(),
  }),
]);

export type CreateVisitInput = z.infer<typeof createVisitSchema>;
export type ListVisitsQuery = z.infer<typeof listVisitsSchema>;
export type UpdateVisitInput = z.infer<typeof updateVisitSchema>;
