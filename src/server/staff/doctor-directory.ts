import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { AccessError, type AccessContext } from "@/server/access/access";
import { readOperations } from "@/server/operations/store";
import { StaffAdminError } from "./administration";

export const createDoctorDirectorySchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  specialty: z.string().trim().max(150),
  postGraduation: z.string().trim().max(300).optional(),
  qualifications: z.string().trim().max(300),
  licenseNumber: z.string().trim().max(100),
  contact: z.string().trim().max(120),
  active: z.boolean(),
  consultationAvailable: z.boolean(),
  appointmentEligible: z.boolean(),
  staffProfileId: z.string().min(1).nullable(),
  branchIds: z.array(z.string().min(1)).max(1, "Choose one clinic for this doctor."),
}).strict();

export const doctorDirectorySchema = z.object({
  id: z.string().min(1),
  fullName: z.string().trim().min(2).max(120),
  specialty: z.string().trim().max(150),
  postGraduation: z.string().trim().max(300).optional(),
  qualifications: z.string().trim().max(300),
  licenseNumber: z.string().trim().max(100),
  contact: z.string().trim().max(120),
  active: z.boolean(),
  consultationAvailable: z.boolean(),
  appointmentEligible: z.boolean(),
  staffProfileId: z.string().min(1).nullable(),
  branchIds: z.array(z.string().min(1)).max(1, "Choose one clinic for this doctor."),
  expectedUpdatedAt: z.iso.datetime(),
}).strict();

export async function listDoctorDirectory(access: AccessContext) {
  if (!access.permissions.has("patients.read")) throw new AccessError(403, "Patient access is required.");
  const [rows, store] = await Promise.all([
    prisma.doctorDirectory.findMany({
      where: access.isCentral ? {} : { branches: { some: { branchId: access.branchId! } } },
      include: { branches: { where: access.branchId ? { branchId: access.branchId } : {}, include: { branch: { select: { name: true } } } }, staffProfile: { select: { userId: true, branchId: true, user: { select: { name: true, active: true } } } } },
      orderBy: { fullName: "asc" },
    }),
    readOperations(),
  ]);
  return rows.map(row => {
    const portfolio = store.doctorPortfolios[row.id];
    return {
      id: row.id, fullName: row.fullName, specialty: row.specialty, qualifications: row.qualifications, postGraduation: row.postGraduation,
      licenseNumber: row.licenseNumber, contact: row.contact, active: row.active,
      consultationAvailable: row.consultationAvailable, appointmentEligible: row.appointmentEligible,
      staffProfileId: row.staffProfileId, linkedStaffName: row.staffProfile?.user.name ?? null,
      branchIds: row.branches.map(item => item.branchId), branchNames: row.branches.map(item => item.branch.name),
      updatedAt: row.updatedAt.toISOString(),
      experience: portfolio?.experience ?? "",
      verificationStatus: portfolio?.verificationStatus ?? "PENDING",
      description: portfolio?.description ?? "",
      services: portfolio?.services ?? "",
      languages: portfolio?.languages ?? "",
      availableDays: portfolio?.availableDays ?? "",
      consultationHours: portfolio?.consultationHours ?? "",
      photo: portfolio?.photo ?? "",
      showOnWebsite: portfolio?.showOnWebsite ?? true,
      featureOnHomepage: portfolio?.featureOnHomepage ?? false,
    };
  });
}

export async function createDoctorDirectory(access: AccessContext, input: z.infer<typeof createDoctorDirectorySchema>) {
  if (!access.isCentral || !access.permissions.has("staff.manage")) throw new AccessError(403, "Central staff management is required.");
  if (input.branchIds.length > 1) throw new StaffAdminError("Choose one clinic for this doctor.");
  return prisma.$transaction(async tx => {
    const existing = await tx.doctorDirectory.findUnique({ where: { fullName: input.fullName } });
    if (existing) throw new StaffAdminError("A doctor with this full name already exists.", 409);
    if (input.branchIds.length) {
      const branchCount = await tx.branch.count({ where: { id: { in: input.branchIds }, active: true } });
      if (branchCount !== input.branchIds.length) throw new StaffAdminError("Choose active branches only.");
    }
    if (input.staffProfileId) {
      const staff = await tx.staffProfile.findUnique({ where: { id: input.staffProfileId }, include: { user: { include: { role: true } } } });
      if (!staff || !staff.active || !staff.user.active || staff.user.role.code !== "DENTIST" || !input.branchIds.includes(staff.branchId)) {
        throw new StaffAdminError("Link an active dentist account at one of the selected branches.");
      }
    }
    if (input.appointmentEligible && (!input.staffProfileId || !input.consultationAvailable || !input.active)) {
      throw new StaffAdminError("Booking eligibility requires an active linked dentist who is available for consultation.");
    }
    const created = await tx.doctorDirectory.create({
      data: {
        fullName: input.fullName,
        specialty: input.specialty || null,
        qualifications: input.qualifications || null, postGraduation: input.postGraduation === undefined ? undefined : input.postGraduation || null,
        licenseNumber: input.licenseNumber || null,
        contact: input.contact || null,
        active: input.active,
        consultationAvailable: input.consultationAvailable,
        appointmentEligible: input.appointmentEligible,
        staffProfileId: input.staffProfileId,
      },
    });
    if (input.branchIds.length) {
      await tx.doctorAffiliation.createMany({ data: input.branchIds.map(branchId => ({ doctorId: created.id, branchId })) });
    }
    await tx.auditEvent.create({ data: { actorId: access.userId, action: "doctor-directory.created", subject: "doctor-directory", subjectId: created.id } });
    return { id: created.id };
  });
}

export async function updateDoctorDirectory(access: AccessContext, input: z.infer<typeof doctorDirectorySchema>) {
  if (!access.isCentral || !access.permissions.has("staff.manage")) throw new AccessError(403, "Central staff management is required.");
  if (input.branchIds.length > 1) throw new StaffAdminError("Choose one clinic for this doctor.");
  return prisma.$transaction(async tx => {
    const current = await tx.doctorDirectory.findUnique({ where: { id: input.id } });
    if (!current) throw new StaffAdminError("Doctor directory record not found.", 404);
    if (current.updatedAt.toISOString() !== input.expectedUpdatedAt) throw new StaffAdminError("Doctor profile changed. Refresh and try again.", 409);
    const branchCount = await tx.branch.count({ where: { id: { in: input.branchIds }, active: true } });
    if (branchCount !== input.branchIds.length) throw new StaffAdminError("Choose active branches only.");
    if (input.staffProfileId) {
      const staff = await tx.staffProfile.findUnique({ where: { id: input.staffProfileId }, include: { user: { include: { role: true } } } });
      if (!staff || !staff.active || !staff.user.active || staff.user.role.code !== "DENTIST" || !input.branchIds.includes(staff.branchId)) throw new StaffAdminError("Link an active dentist account at one of the selected branches.");
    }
    if (input.appointmentEligible && (!input.staffProfileId || !input.consultationAvailable || !input.active)) throw new StaffAdminError("Booking eligibility requires an active linked dentist who is available for consultation.");
    const result = await tx.doctorDirectory.updateMany({ where: { id: input.id, updatedAt: new Date(input.expectedUpdatedAt) }, data: {
      fullName: input.fullName, specialty: input.specialty || null, qualifications: input.qualifications || null, postGraduation: input.postGraduation === undefined ? undefined : input.postGraduation || null,
      licenseNumber: input.licenseNumber || null, contact: input.contact || null,
      active: input.active, consultationAvailable: input.consultationAvailable,
      appointmentEligible: input.appointmentEligible, staffProfileId: input.staffProfileId,
    } });
    if (!result.count) throw new StaffAdminError("Doctor profile changed. Refresh and try again.", 409);
    await tx.doctorAffiliation.deleteMany({ where: { doctorId: input.id } });
    if (input.branchIds.length) await tx.doctorAffiliation.createMany({ data: input.branchIds.map(branchId => ({ doctorId: input.id, branchId })) });
    await tx.auditEvent.create({ data: { actorId: access.userId, action: "doctor-directory.updated", subject: "doctor-directory", subjectId: input.id } });
    return { id: input.id };
  });
}
