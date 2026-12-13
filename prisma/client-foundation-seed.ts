import type { PrismaClient } from "../src/generated/prisma/client";

export const clinicBranches = [
  { code: "ALE-BTL-01", name: "Butwal Head Office", district: "Rupandehi", isHead: true },
  { code: "ALE-BTL-02", name: "Bhupu Sainik Branch", district: "Rupandehi", isHead: false },
  { code: "ALE-BTL-03", name: "Bhupu Sainik Branch 2", district: "Rupandehi", isHead: false },
  { code: "ALE-PAL-01", name: "Ale Dental Clinic, Tansen-04, Hulak Chowk", district: "Palpa", isHead: false },
  { code: "ALE-PAL-02", name: "Palpa Branch 2", district: "Palpa", isHead: false },
];

export const suppliedDoctors = [
  "Dr. Birat Thapa",
  "Dr. Manoj Ale",
  "Dr. Santosh Kandel",
  "Dr. Pravina Kunwar Magar",
  "Dr. Priya Ale",
  "Dr. Gyanendra Jha",
  "Dr. Barsha Thapa",
  "Dr. Sudha Kumari Ale",
  "Dr. Nashib Pandey",
  "Dr. Manju Gubhaju",
  "Dr. Suchana Adhikari",
  "Dr. Bishnu Poudel",
  "Dr. Neelam Thapa",
  "Dr. Binek Neupane",
  "Dr. Raju Shrestha",
  "Dr. Rosy Jha",
  "Dr. Sunil Ale",
  "Dr. Suresh Dahal",
  "Dr. Joseph Bista",
  "Dr. Pratikshya Neupane",
  "Dr. Pratikshya Aryal",
  "Dr. Santosh Khadel",
] as const;

const haematology = [
  "CBC",
  "Total Leukocytes Count",
  "Neutrophils",
  "Lymphocytes",
  "Monocytes",
  "Eosinophils",
  "Basophils",
  "Haemoglobin",
  "Total RBC Count",
  "Platelets Count",
  "Bleeding Time & Clotting Time (BT/CT)",
];

const biochemistry = [
  "UREA",
  "CREATININE",
  "SODIUM",
  "POTASSIUM",
  "Total Bilirubin",
  "Direct Bilirubin",
  "SGPT",
  "SGOT",
  "Alkaline Phosphatase",
  "Cholesterol",
  "Triglyceride",
  "HDL",
  "LDL",
  "VLDL",
  "Fasting Blood Sugar",
  "HbA1c (Glycated Haemoglobin)",
];

const dentalLabWork = [
  "Zirconia Crown (Monolithic)",
  "Zirconia Crown (Layered Multi-unit)",
  "PFM (Porcelain Fused to Metal) Crown",
  "E-Max Lithium Disilicate Crown/Veneer",
  "Complete Denture (BPS Acrylic Full Set)",
  "Cast Partial Denture (CPD Cobalt-Chromium)",
  "Flexible Partial Denture (Valplast)",
  "Acrylic Removable Partial Denture",
  "Orthodontic Retainer (Hawley / Essix)",
  "Clear Aligners (Step Set)",
  "Occlusal Splint / Night Guard",
  "Custom Bleaching Trays",
  "Custom Cast Post & Core",
  "Dental Implant Abutment & Crown",
  "Temporary Acrylic Crown / Bridge",
];

const radiology = [
  "Intraoral RVG / IOPA Digital X-Ray",
  "Dental OPG Panoramic Radiograph",
  "CBCT Sectional 3D Scan",
];

export async function seedClientFoundation(prisma: PrismaClient) {
  for (const item of clinicBranches) {
    const branch = await prisma.branch.upsert({
      where: { code: item.code },
      update: { name: item.name, isHead: item.isHead, district: item.district, publicListed: true },
      create: { ...item, publicListed: true },
    });
    for (const [department, names] of [
      ["Haematology", haematology],
      ["Biochemistry", biochemistry],
      ["Dental Lab Work", dentalLabWork],
      ["Radiology/Imaging", radiology],
    ] as const) {
      for (const name of names) {
        await prisma.labTest.upsert({
          where: { branchId_name: { branchId: branch.id, name } },
          update: { department, active: true },
          create: { branchId: branch.id, name, department, active: true },
        });
      }
    }
  }

  // Administrative affiliation does not replace central permission scope.
  const head = await prisma.branch.findFirstOrThrow({ where: { isHead: true } });
  await prisma.branch.updateMany({ where: { id: head.id, branchHeadName: null }, data: { branchHeadName: "Manoj Ale" } });
  await prisma.user.updateMany({ where: { homeBranchId: null, role: { code: { in: ["SUPER_ADMIN", "ADMIN_ASSISTANT"] } } }, data: { homeBranchId: head.id } });

  const butwalTwo = await prisma.branch.findUniqueOrThrow({ where: { code: "ALE-BTL-02" } });
  await prisma.pendingClinicIdentity.upsert({
    where: { name: "Bhupu Sainik Dental Pvt Ltd" },
    update: { branchId: butwalTwo.id },
    create: {
      name: "Bhupu Sainik Dental Pvt Ltd",
      branchId: butwalTwo.id,
      note: "Client-confirmed association with Bhupu Sainik Branch (ALE-BTL-02).",
    },
  });

  await seedDoctorRoster(prisma);
}

export const rosterBranch: Readonly<Record<string, string>> = {
  "Dr. Joseph Bista": "ALE-PAL-01",
  "Dr. Binek Neupane": "ALE-PAL-01",
  "Dr. Pratikshya Aryal": "ALE-PAL-01",
  "Dr. Barsha Thapa": "ALE-BTL-02",
  "Dr. Santosh Khadel": "ALE-BTL-02",
  "Dr. Gyanendra Jha": "ALE-BTL-02",
  "Dr. Nashib Pandey": "ALE-BTL-02",
};

export async function seedDoctorRoster(prisma: PrismaClient) {
  await prisma.$transaction(async tx => {
    const rollout = "clinic-doctor-roster-2026-12-11";
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${rollout}))::text`;
    if (await tx.auditEvent.findUnique({ where: { id: rollout } })) return;
    await tx.branch.updateMany({ where: { code: "ALE-PAL-01", name: "Palpa Branch 1" },
      data: { name: "Ale Dental Clinic, Tansen-04, Hulak Chowk" } });
    const dentist = await tx.role.findUniqueOrThrow({ where: { code: "DENTIST" } });
    const branches = await tx.branch.findMany({ where: { code: { in: clinicBranches.map(b => b.code) } } });
    for (const fullName of suppliedDoctors) {
      const slug = fullName.toLowerCase().replace(/[^a-z0-9]/g, "");
      const target = branches.find(b => b.code === rosterBranch[fullName]);
      if (rosterBranch[fullName] && !target?.active) throw new Error("Missing active clinic for " + fullName);
      const doc = await tx.doctorDirectory.upsert({ where: { fullName }, update: {}, create: { fullName } });
      const generated = await tx.user.findMany({
        where: { id: { in: branches.map(b => `usr-${slug}-${b.code.toLowerCase()}`) },
          email: { endsWith: "@aledental.invalid" }, accounts: { none: {} }, roleId: dentist.id },
        select: { id: true, branchId: true, staffProfile: { select: { id: true } } },
      });
      const retired = generated.filter(u => u.branchId !== target?.id);
      await tx.staffProfile.updateMany({ where: { userId: { in: retired.map(u => u.id) } }, data: { active: false } });
      await tx.user.updateMany({ where: { id: { in: retired.map(u => u.id) } }, data: { active: false } });
      if (!target) {
        if (generated.some(u => u.staffProfile?.id === doc.staffProfileId)) {
          await tx.doctorDirectory.update({ where: { id: doc.id }, data: { staffProfileId: null, consultationAvailable: false, appointmentEligible: false } });
          await tx.doctorAffiliation.deleteMany({ where: { doctorId: doc.id, branch: { code: { in: ["ALE-BTL-01", "ALE-BTL-02"] } } } });
        }
        continue;
      }
      const conflict = await tx.user.findFirst({ where: { active: true, roleId: dentist.id,
        branchId: { not: target.id }, name: { equals: fullName, mode: "insensitive" } }, select: { id: true } });
      if (conflict) throw new Error("Review the existing sign-in account at another clinic for " + fullName);
      const existing = await tx.staffProfile.findMany({ where: { branchId: target.id, active: true,
        user: { name: fullName, roleId: dentist.id, active: true } }, select: { id: true, userId: true } });
      const personal = existing.filter(p => !generated.some(u => u.id === p.userId));
      if (personal.length > 1) throw new Error("Review duplicate dentist accounts for " + fullName);
      let staff = personal[0] ?? existing[0];
      if (!staff) {
        const suffix = slug + "-" + target.code.toLowerCase();
        const user = await tx.user.create({ data: { id: "usr-" + suffix, name: fullName,
          email: slug + "." + target.code.toLowerCase() + "@aledental.invalid", branchId: target.id, roleId: dentist.id } });
        staff = await tx.staffProfile.create({ data: { id: "stf-" + suffix, userId: user.id, branchId: target.id, designation: "Dentist" } });
      }
      const duplicates = generated.filter(u => u.branchId === target.id && u.id !== staff.userId).map(u => u.id);
      await tx.staffProfile.updateMany({ where: { userId: { in: duplicates } }, data: { active: false } });
      await tx.user.updateMany({ where: { id: { in: duplicates } }, data: { active: false } });
      await tx.doctorAffiliation.deleteMany({ where: { doctorId: doc.id, branchId: { not: target.id } } });
      await tx.doctorAffiliation.upsert({ where: { doctorId_branchId: { doctorId: doc.id, branchId: target.id } },
        update: {}, create: { doctorId: doc.id, branchId: target.id } });
      await tx.doctorDirectory.update({ where: { id: doc.id }, data: {
        staffProfileId: staff.id, active: true, appointmentEligible: true, consultationAvailable: true,
      } });
    }
    await tx.auditEvent.create({ data: { id: rollout, action: "doctor-directory.roster_applied", subject: "doctor-directory", subjectId: rollout } });
  }, { timeout: 60_000 });
}
