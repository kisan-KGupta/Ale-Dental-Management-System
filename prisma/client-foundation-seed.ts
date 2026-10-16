import type { PrismaClient } from "../src/generated/prisma/client";

export const clinicBranches = [
  { code: "ALE-BTL-01", name: "Butwal Head Branch", district: "Rupandehi", isHead: true },
  { code: "ALE-BTL-02", name: "Butwal Branch 2", district: "Rupandehi", isHead: false },
  { code: "ALE-BTL-03", name: "Butwal Branch 3", district: "Rupandehi", isHead: false },
  { code: "ALE-PAL-01", name: "Palpa Branch 1", district: "Palpa", isHead: false },
  { code: "ALE-PAL-02", name: "Palpa Branch 2", district: "Palpa", isHead: false },
];
export const suppliedDoctors = [
  "Dr. Birat Thapa", "Dr. Santosh Kandel", "Dr. Barsha Thapa",
  "Dr. Manju Gubhaju", "Dr. Sudha Kumari Ale", "Dr. Pravina Kunwar Magar",
  "Dr. Bishnu Poudel", "Dr. Nashib Pandey", "Dr. Gyanendra Jha",
  "Dr. Joseph Bista", "Dr. Binek Neupane", "Dr. Pratikshya Neupane",
] as const;
const haematology = ["CBC", "Total Leukocytes Count", "Neutrophils", "Lymphocytes", "Monocytes", "Eosinophils", "Basophils", "Haemoglobin", "Total RBC Count", "Platelets Count"];
const biochemistry = ["UREA", "CREATININE", "SODIUM", "POTASSIUM", "Total Bilirubin", "Direct Bilirubin", "SGPT", "SGOT", "Alkaline Phosphatase", "Cholesterol", "Triglyceride", "HDL", "LDL", "VLDL", "Fasting Blood Sugar"];

export async function seedClientFoundation(prisma: PrismaClient) {
  for (const item of clinicBranches) {
    const branch = await prisma.branch.upsert({ where: { code: item.code }, update: {}, create: { ...item, publicListed: true } });
    for (const [department, names] of [["Haematology", haematology], ["Biochemistry", biochemistry]] as const) {
      for (const name of names) await prisma.labTest.upsert({ where: { branchId_name: { branchId: branch.id, name } }, update: {}, create: { branchId: branch.id, name, department } });
    }
  }
  // Administrative affiliation does not replace central permission scope.
  const head = await prisma.branch.findFirstOrThrow({ where: { isHead: true } });
  await prisma.branch.updateMany({ where: { id: head.id, branchHeadName: null }, data: { branchHeadName: "Manoj Ale" } });
  await prisma.user.updateMany({ where: { homeBranchId: null, role: { code: { in: ["SUPER_ADMIN", "ADMIN_ASSISTANT"] } } }, data: { homeBranchId: head.id } });
  const butwalTwo = await prisma.branch.findUniqueOrThrow({ where: { code: "ALE-BTL-02" } });
  await prisma.pendingClinicIdentity.upsert({ where: { name: "Bhupu Sainik Dental Pvt Ltd" }, update: {}, create: { name: "Bhupu Sainik Dental Pvt Ltd", branchId: butwalTwo.id, note: "Client-confirmed association with Butwal Branch 2. Legal/trading/display-name classification remains unconfirmed." } });
  for (const fullName of suppliedDoctors) {
    await prisma.doctorDirectory.upsert({ where: { fullName }, update: {}, create: { fullName } });
  }
}
