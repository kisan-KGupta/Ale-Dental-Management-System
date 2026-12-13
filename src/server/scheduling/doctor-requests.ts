import type { AccessContext } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";

export async function pendingDoctorRequests(access: AccessContext, doctorId?: string) {
  if (!access.permissions.has("appointments.read") || (!access.isCentral && !access.branchId)) return [];
  if (!doctorId && access.roleCode !== "DENTIST") return [];
  const branch = access.branchId ? { branchId: access.branchId } : {};
  const rows = await prisma.appointmentRequest.findMany({
    where: {
      ...branch, status: "PENDING", doctorId,
      doctor: { ...branch, active: true, ...(access.roleCode === "DENTIST" ? { userId: access.userId } : {}) },
    },
    select: { id: true, preferredDate: true, timePreference: true, patientName: true, service: { select: { name: true } } },
    orderBy: [{ preferredDate: "asc" }, { createdAt: "asc" }], take: 100,
  });
  return rows.map(row => ({
    id: row.id, name: row.patientName, date: row.preferredDate.toISOString().slice(0, 10),
    time: row.timePreference, service: row.service?.name ?? "Consultation",
  }));
}
