import "dotenv/config";
import fs from "fs";
import path from "path";
import { prisma } from "../src/server/db/prisma";
import { bsToAd } from "../src/lib/bikram-sambat";

interface PatientRecordJson {
  name: string;
  phone: string | null;
  registrationNumber: string;
  registrationDateBs: string;
  doctor: string;
  branchCode: string;
}

async function main() {
  const jsonPath = path.join(process.cwd(), "src/data/fixtures/real-patients.json");
  if (!fs.existsSync(jsonPath)) {
    throw new Error(`Data file not found at ${jsonPath}`);
  }

  const raw = fs.readFileSync(jsonPath, "utf-8");
  const records: PatientRecordJson[] = JSON.parse(raw);
  console.log(`Starting import of ${records.length} patients from Excel data...`);

  // Cache branches
  const branches = await prisma.branch.findMany({ select: { id: true, code: true } });
  const branchMap = new Map(branches.map(b => [b.code, b.id]));

  const bhupuId = branchMap.get("ALE-BTL-02");
  const headId = branchMap.get("ALE-BTL-01");

  if (!bhupuId || !headId) {
    throw new Error("Required branches ALE-BTL-01 and ALE-BTL-02 not found in database.");
  }

  let importedPatients = 0;
  let importedBranchRegistrations = 0;

  // Process in batches of 100
  const batchSize = 100;
  for (let i = 0; i < records.length; i += batchSize) {
    const chunk = records.slice(i, i + batchSize);
    await prisma.$transaction(async (tx) => {
      for (const item of chunk) {
        const branchId = branchMap.get(item.branchCode) || bhupuId;

        // Parse BS Date
        let regDate = new Date();
        const parts = item.registrationDateBs.split("/").map(Number);
        if (parts.length === 3 && parts[0] >= 2070 && parts[0] <= 2085) {
          const adStr = bsToAd(parts[0], parts[1], parts[2]);
          if (adStr) {
            regDate = new Date(adStr);
          }
        }

        // Upsert patient
        const patient = await tx.patient.upsert({
          where: { patientNumber: item.registrationNumber },
          update: {
            name: item.name,
            phone: item.phone || undefined,
            active: true,
          },
          create: {
            patientNumber: item.registrationNumber,
            name: item.name,
            phone: item.phone,
            active: true,
            createdAt: regDate,
          },
        });
        importedPatients++;

        // Upsert branch patient registration
        await tx.branchPatient.upsert({
          where: {
            branchId_patientId: {
              branchId,
              patientId: patient.id,
            },
          },
          update: {},
          create: {
            branchId,
            patientId: patient.id,
            registeredAt: regDate,
          },
        });
        importedBranchRegistrations++;
      }
    });

    if ((i + batchSize) % 500 === 0 || i + batchSize >= records.length) {
      console.log(`Progress: ${Math.min(i + batchSize, records.length)}/${records.length} processed.`);
    }
  }

  console.log(`✅ Completed import: ${importedPatients} patients processed, ${importedBranchRegistrations} branch registrations linked.`);
}

main()
  .catch((e) => {
    console.error("Import failed:", e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
