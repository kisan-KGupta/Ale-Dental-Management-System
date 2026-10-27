import type { PrismaClient } from "../src/generated/prisma/client";

export const clinicBranches = [
  { code: "ALE-BTL-01", name: "Butwal Head Office", district: "Rupandehi", isHead: true },
  { code: "ALE-BTL-02", name: "Bhupu Sainik Branch", district: "Rupandehi", isHead: false },
  { code: "ALE-BTL-03", name: "Bhupu Sainik Branch 2", district: "Rupandehi", isHead: false },
  { code: "ALE-PAL-01", name: "Palpa Branch 1", district: "Palpa", isHead: false },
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

  const bhupuBranch = await prisma.branch.findUniqueOrThrow({ where: { code: "ALE-BTL-02" } });
  const headBranch = await prisma.branch.findUniqueOrThrow({ where: { code: "ALE-BTL-01" } });
  const bhupuBranch2 = await prisma.branch.findUnique({ where: { code: "ALE-BTL-03" } });
  const activeBranches = [headBranch, bhupuBranch, bhupuBranch2].filter(Boolean) as typeof clinicBranches;

  const dentistRole = await prisma.role.findFirst({ where: { code: "DENTIST" } });

  for (const fullName of suppliedDoctors) {
    const slug = fullName.toLowerCase().replace(/[^a-z0-9]/g, "");
    let primaryStaffProfileId: string | null = null;

    if (dentistRole) {
      for (const branch of activeBranches) {
        const branchRecord = await prisma.branch.findUnique({ where: { code: branch.code } });
        if (!branchRecord) continue;

        const userId = `usr-${slug}-${branch.code.toLowerCase()}`;
        const staffProfileId = `stf-${slug}-${branch.code.toLowerCase()}`;
        const email = `${slug}.${branch.code.toLowerCase()}@aledental.invalid`;

        const user = await prisma.user.upsert({
          where: { id: userId },
          update: { name: fullName, active: true, roleId: dentistRole.id, branchId: branchRecord.id, homeBranchId: branchRecord.id },
          create: { id: userId, name: fullName, email, active: true, roleId: dentistRole.id, branchId: branchRecord.id, homeBranchId: branchRecord.id },
        });

        const staff = await prisma.staffProfile.upsert({
          where: { id: staffProfileId },
          update: { active: true, designation: "Consultant Dental Surgeon", branchId: branchRecord.id },
          create: { id: staffProfileId, userId: user.id, branchId: branchRecord.id, designation: "Consultant Dental Surgeon", active: true },
        });

        if (branch.code === "ALE-BTL-02" || (branch.code === "ALE-BTL-01" && fullName.includes("Manoj"))) {
          primaryStaffProfileId = staff.id;
        }
      }
    }

    const doc = await prisma.doctorDirectory.upsert({
      where: { fullName },
      update: {
        active: true,
        consultationAvailable: true,
        appointmentEligible: primaryStaffProfileId ? true : false,
        ...(primaryStaffProfileId ? { staffProfileId: primaryStaffProfileId } : {}),
      },
      create: {
        fullName,
        active: true,
        consultationAvailable: true,
        appointmentEligible: primaryStaffProfileId ? true : false,
        ...(primaryStaffProfileId ? { staffProfileId: primaryStaffProfileId } : {}),
      },
    });

    // Affiliate with Bhupu Sainik Branch and Butwal Head Office
    await prisma.doctorAffiliation.upsert({
      where: { doctorId_branchId: { doctorId: doc.id, branchId: bhupuBranch.id } },
      update: {},
      create: { doctorId: doc.id, branchId: bhupuBranch.id },
    });
    await prisma.doctorAffiliation.upsert({
      where: { doctorId_branchId: { doctorId: doc.id, branchId: headBranch.id } },
      update: {},
      create: { doctorId: doc.id, branchId: headBranch.id },
    });
  }
}

