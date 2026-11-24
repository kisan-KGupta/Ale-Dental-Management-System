import { prisma } from "@/server/db/prisma";
import type { AccessContext } from "@/server/access/access";

export async function listPatients(
  access: AccessContext,
  options?: { search?: string; take?: number; skip?: number },
) {
  const take = Math.min(Math.max(options?.take ?? 100, 1), 2000);
  const skip = options?.skip ?? 0;
  const search = options?.search?.trim();

  const whereBranch = access.branchId
    ? { registrations: { some: { branchId: access.branchId } } }
    : {};

  const whereSearch = search
    ? {
        OR: [
          { name: { contains: search, mode: "insensitive" as const } },
          { phone: { contains: search } },
          { patientNumber: { contains: search, mode: "insensitive" as const } },
        ],
      }
    : {};

  return prisma.patient.findMany({
    where: {
      active: true,
      ...whereBranch,
      ...whereSearch,
    },
    select: {
      id: true,
      patientNumber: true,
      name: true,
      phone: true,
      age: true,
      gender: true,
      address: true,
      emergencyContact: true,
      medicalAlerts: true,
      active: true,
      createdAt: true,
      registrations: {
        where: access.branchId ? { branchId: access.branchId } : {},
        select: { branchId: true, registerNumber: true },
      },
    },
    orderBy: { createdAt: "desc" },
    take,
    skip,
  });
}

