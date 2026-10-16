import { prisma } from "@/server/db/prisma";
import type { AccessContext } from "@/server/access/access";

export async function listPatients(access: AccessContext) {
  return prisma.patient.findMany({
    where: access.branchId
      ? { registrations: { some: { branchId: access.branchId } } }
      : {},
    select: {
      id: true,
      patientNumber: true,
      name: true,
      phone: true,
      registrations: {
        where: access.branchId ? { branchId: access.branchId } : {},
        select: { branchId: true, registerNumber: true },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}
