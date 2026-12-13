import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prisma } from "../../src/server/db/prisma";
import { listDoctorDirectory, updateDoctorDirectory } from "../../src/server/staff/doctor-directory";
import { suppliedDoctors, rosterBranch } from "../../prisma/client-foundation-seed";
import type { AccessContext } from "../../src/server/access/access";

test("confirmed clinic rosters and owner-managed doctor assignments remain branch scoped", async () => {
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
    assert.deepEqual((await listDoctorDirectory({ ...scoped, branchId: butwalTwo.id })).map(d => d.fullName).sort(), Object.keys(rosterBranch).filter(name => rosterBranch[name] === butwalTwo.code).sort());
    assert.deepEqual((await listDoctorDirectory(scoped)).map(d => d.fullName).sort(), Object.keys(rosterBranch).filter(name => rosterBranch[name] === palpa.code).sort());
    const input = { id: doctor.id, fullName: doctor.fullName, specialty: "", qualifications: "", licenseNumber: "", contact: "", active: true, consultationAvailable: false, appointmentEligible: false, staffProfileId: null, branchIds: [palpa.id], expectedUpdatedAt: doctor.updatedAt.toISOString() };
    await assert.rejects(() => updateDoctorDirectory(scoped, input));
    await assert.rejects(() => updateDoctorDirectory(access, { ...input, appointmentEligible: true }));
    const initialUserCount = await prisma.user.count({ where: { name: doctor.fullName } });
    await updateDoctorDirectory(access, input);
    const visible = await listDoctorDirectory(scoped);
    const added = visible.find(d => d.fullName === doctor.fullName)!;
    assert.ok(added);
    assert.deepEqual(new Set(added.branchIds), new Set([palpa.id]));
    assert.equal(added.linkedStaffName, null);
    assert.equal(await prisma.user.count({ where: { name: doctor.fullName } }), initialUserCount);
    const role = await prisma.role.findUniqueOrThrow({ where: { code: "DENTIST" } });
    await prisma.user.create({ data: { id: syntheticDentistId, name: "Synthetic directory link dentist", email: `${syntheticDentistId}@example.invalid`, roleId: role.id, branchId: palpa.id } });
    await prisma.staffProfile.create({ data: { userId: syntheticDentistId, branchId: palpa.id, designation: "Dentist" } });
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
