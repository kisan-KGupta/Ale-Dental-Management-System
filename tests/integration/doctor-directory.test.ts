import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prisma } from "../../src/server/db/prisma";
import { listDoctorDirectory, updateDoctorDirectory } from "../../src/server/staff/doctor-directory";
import { suppliedDoctors } from "../../prisma/client-foundation-seed";
import type { AccessContext } from "../../src/server/access/access";

test("supplied doctors remain unassigned, unlinked and unavailable until central staff confirm them", async () => {
  const head = await prisma.branch.findUniqueOrThrow({ where: { code: "ALE-BTL-01" } });
  const palpa = await prisma.branch.findUniqueOrThrow({ where: { code: "ALE-PAL-01" } });
  const adminUser = await prisma.user.findFirstOrThrow({ where: { role: { code: "SUPER_ADMIN" }, active: true } });
  const access: AccessContext = { userId: adminUser.id, roleCode: "SUPER_ADMIN", branchId: null, isCentral: true, permissions: new Set(["patients.read", "staff.manage"]) };
  const scoped: AccessContext = { userId: randomUUID(), roleCode: "RECEPTIONIST", branchId: palpa.id, isCentral: false, permissions: new Set(["patients.read"]) };
  const doctor = await prisma.doctorDirectory.findUniqueOrThrow({ where: { fullName: "Dr. Birat Thapa" }, include: { branches: true } });
  const originalBranches = doctor.branches.map((b) => b.branchId);
  const syntheticDentistId = randomUUID();
  const original = { fullName: doctor.fullName, specialty: doctor.specialty, qualifications: doctor.qualifications, licenseNumber: doctor.licenseNumber, contact: doctor.contact, active: doctor.active, consultationAvailable: doctor.consultationAvailable, appointmentEligible: doctor.appointmentEligible, staffProfileId: doctor.staffProfileId };
  try {
    for (const fullName of suppliedDoctors) {
      const profile = await prisma.doctorDirectory.findUniqueOrThrow({ where: { fullName } });
      assert.ok(profile.id);
    }
    const butwalTwo = await prisma.branch.findUniqueOrThrow({ where: { code: "ALE-BTL-02" } });
    assert.equal(await prisma.pendingClinicIdentity.count({ where: { name: "Bhupu Sainik Dental Pvt Ltd", branchId: butwalTwo.id } }), 1);
    assert.equal(head.branchHeadName, "Manoj Ale");
    assert.equal((await listDoctorDirectory(scoped)).length, 0);
    const input = { id: doctor.id, fullName: doctor.fullName, specialty: "", qualifications: "", licenseNumber: "", contact: "", active: true, consultationAvailable: false, appointmentEligible: false, staffProfileId: null, branchIds: [head.id, palpa.id], expectedUpdatedAt: doctor.updatedAt.toISOString() };
    await assert.rejects(() => updateDoctorDirectory(scoped, input));
    await assert.rejects(() => updateDoctorDirectory(access, { ...input, appointmentEligible: true }));
    const initialUserCount = await prisma.user.count({ where: { name: doctor.fullName } });
    await updateDoctorDirectory(access, input);
    const visible = await listDoctorDirectory(scoped);
    assert.equal(visible.length, 1); assert.equal(visible[0].fullName, doctor.fullName);
    assert.deepEqual(new Set(visible[0].branchIds), new Set([head.id, palpa.id]));
    assert.equal(visible[0].linkedStaffName, null);
    assert.equal(await prisma.user.count({ where: { name: doctor.fullName } }), initialUserCount);
    const role = await prisma.role.findUniqueOrThrow({ where: { code: "DENTIST" } });
    await prisma.user.create({ data: { id: syntheticDentistId, name: "Synthetic directory link dentist", email: `${syntheticDentistId}@example.invalid`, roleId: role.id, branchId: head.id } });
    await prisma.staffProfile.create({ data: { userId: syntheticDentistId, branchId: head.id, designation: "Dentist" } });
    const linked = await prisma.staffProfile.findUniqueOrThrow({ where: { userId: syntheticDentistId } });
    const changed = await prisma.doctorDirectory.findUniqueOrThrow({ where: { id: doctor.id } });
    await updateDoctorDirectory(access, { ...input, expectedUpdatedAt: changed.updatedAt.toISOString(), consultationAvailable: true, appointmentEligible: true, staffProfileId: linked.id });
    assert.equal((await prisma.doctorDirectory.findUniqueOrThrow({ where: { id: doctor.id } })).appointmentEligible, true);
  } finally {
    await prisma.doctorDirectory.updateMany({ where: { id: doctor.id }, data: { appointmentEligible: false } });
    await prisma.doctorDirectory.updateMany({ where: { id: doctor.id }, data: { staffProfileId: null } });
    await prisma.doctorAffiliation.deleteMany({ where: { doctorId: doctor.id } });
    if (original.staffProfileId) {
      await prisma.doctorDirectory.update({ where: { id: doctor.id }, data: { ...original } });
    } else {
      await prisma.doctorDirectory.update({ where: { id: doctor.id }, data: { ...original, appointmentEligible: false } });
    }
    for (const bId of originalBranches) {
      await prisma.doctorAffiliation.create({ data: { doctorId: doctor.id, branchId: bId } });
    }
    await prisma.auditEvent.deleteMany({ where: { action: "doctor-directory.updated", subjectId: doctor.id } });
    await prisma.staffProfile.deleteMany({ where: { userId: syntheticDentistId } });
    await prisma.user.deleteMany({ where: { id: syntheticDentistId } });
    await prisma.$disconnect();
  }
});
