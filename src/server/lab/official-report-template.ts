import { cbcMembers } from "@/lib/cbc-report";
import { prisma } from "@/server/db/prisma";

type Test = { name: string; department: string; unit?: string; referenceRange?: string; method?: string };
type Group = { name: string; department: string; members: { name: string; subheading?: string }[] };
const haematology = "Haematology";
const biochemistry = "Biochemistry";
export const officialReportTests: Test[] = [
  { name: "Total Leukocytes Count", department: haematology, unit: "/cumm", referenceRange: "4000 - 11000" },
  { name: "Neutrophils", department: haematology, unit: "%", referenceRange: "40 - 60" },
  { name: "Lymphocytes", department: haematology, unit: "%", referenceRange: "20 - 40" },
  { name: "Monocytes", department: haematology, unit: "%", referenceRange: "2 - 10" },
  { name: "Eosinophils", department: haematology, unit: "%", referenceRange: "1 - 6" },
  { name: "Basophils", department: haematology, unit: "%", referenceRange: "0 - 1" },
  { name: "Haemoglobin", department: haematology, unit: "g/dl" },
  { name: "Total RBC Count", department: haematology, unit: "million/cumm" },
  { name: "Packed Cell Volume/Haematocrit", department: haematology, unit: "%" },
  { name: "Mean Cell Volume", department: haematology, unit: "fl", referenceRange: "80 - 101" },
  { name: "Mean Cell Haemoglobin", department: haematology, referenceRange: "27 - 32" },
  { name: "Mean Cell Haemoglobin Concentration", department: haematology, unit: "g/dl", referenceRange: "31 - 37" },
  { name: "Platelets Count", department: haematology, unit: "/cumm", referenceRange: "1,50,000 - 4,00,000" },
  { name: "UREA", department: biochemistry, unit: "mg/dL", referenceRange: "15 - 45", method: "Urease-UV/GLDH" },
  { name: "CREATININE", department: biochemistry, unit: "mg/dL", referenceRange: "0.4 - 1.4", method: "Jaffes Kinetic" },
  { name: "SODIUM", department: biochemistry, unit: "mEq/L", referenceRange: "135 - 146", method: "ISE-Direct" },
  { name: "POTASSIUM", department: biochemistry, unit: "mEq/L", referenceRange: "3.5 - 5.5", method: "ISE-Direct" },
  { name: "Total Bilirubin", department: biochemistry, unit: "mg/dL", referenceRange: "0.2 - 1.2", method: "Diazo Method" },
  { name: "Direct Bilirubin", department: biochemistry, unit: "mg/dL", referenceRange: "0.1 - 0.3", method: "Diazo Method" },
  { name: "SGPT", department: biochemistry, unit: "IU/ml", referenceRange: "0 - 49", method: "UV Kinetic" },
  { name: "SGOT", department: biochemistry, unit: "IU/ml", referenceRange: "0 - 46", method: "UV Kinetic" },
  { name: "Alkaline Phosphatase", department: biochemistry, method: "PNP-AMP Kinetic" },
  { name: "Total Protein", department: biochemistry, unit: "g/dl", referenceRange: "6 - 8" },
  { name: "Albumin", department: biochemistry, unit: "g/dl", referenceRange: "3.4 - 4.7" },
  { name: "Cholesterol", department: biochemistry, unit: "mg/dL", referenceRange: "0 - 200", method: "CHOD-PAP" },
  { name: "Triglyceride", department: biochemistry, unit: "mg/dL", referenceRange: "0 - 150", method: "GPO-PAP" },
  { name: "HDL", department: biochemistry, unit: "mg/dL", method: "Precipitation" },
  { name: "LDL", department: biochemistry, unit: "mg/dL", referenceRange: "0 - 100" },
  { name: "VLDL", department: biochemistry, unit: "mg/dL", referenceRange: "5 - 40" },
  { name: "Fasting Blood Sugar", department: biochemistry, unit: "mg/dL", referenceRange: "60 - 110", method: "GOD-POD" },
];
export const officialReportGroups: Group[] = [
  { name: "CBC", department: haematology, members: cbcMembers },
  { name: "RFT", department: biochemistry, members: ["UREA", "CREATININE", "SODIUM", "POTASSIUM"].map((name) => ({ name })) },
  { name: "LFT", department: biochemistry, members: ["Total Bilirubin", "Direct Bilirubin", "SGPT", "SGOT", "Alkaline Phosphatase", "Total Protein", "Albumin"].map((name) => ({ name })) },
  { name: "LIPID PROFILE", department: biochemistry, members: ["Cholesterol", "Triglyceride", "HDL", "LDL", "VLDL"].map((name) => ({ name })) },
  { name: "Blood Sugar", department: biochemistry, members: [{ name: "Fasting Blood Sugar" }] },
];

export async function installOfficialReportTemplate(actorId: string) {
  const branches = await prisma.branch.findMany({ where: { active: true }, select: { id: true } });
  for (const branch of branches) {
    await prisma.$transaction(async (tx) => {
      const tests = new Map<string, string>();
      for (const item of officialReportTests) {
        const row = await tx.labTest.upsert({ where: { branchId_name: { branchId: branch.id, name: item.name } }, update: {}, create: { branchId: branch.id, active: true, ...item } });
        tests.set(item.name, row.id);
      }
      for (const group of officialReportGroups) {
        const panel = await tx.labPanel.upsert({ where: { branchId_name: { branchId: branch.id, name: group.name } }, update: {}, create: { branchId: branch.id, name: group.name, active: true } });
        for (const [position, member] of group.members.entries()) {
          const labTestId = tests.get(member.name)!;
          await tx.labPanelTest.upsert({ where: { panelId_labTestId: { panelId: panel.id, labTestId } }, update: { position, subheading: member.subheading || null }, create: { panelId: panel.id, labTestId, branchId: branch.id, position, subheading: member.subheading || null } });
        }
      }
      await tx.auditEvent.create({ data: { actorId, branchId: branch.id, action: "lab.official_template_installed", subject: "lab-template", subjectId: branch.id } });
    });
  }
  return { branches: branches.length, tests: officialReportTests.length, panels: officialReportGroups.length };
}
