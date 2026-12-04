import type { Prisma } from "@/generated/prisma/client";
import { OFFICIAL_MEDIMASTER_PRICE_LIST } from "@/features/workspace/medimaster-test-catalog";

export async function addMissingLabTests(db: Prisma.TransactionClient, branchId: string) {
  const existing = await db.labTest.findMany({
    where: { branchId },
    select: { name: true, code: true },
  });
  const names = new Set(existing.map(test => test.name.trim().toLowerCase()));
  const codes = new Set(existing.map(test => test.code));
  const categories: Record<string, string> = {
    Hematology: "Haematology", Radiology: "Radiology/Imaging", "Dental Lab": "Dental Lab Work",
  };
  const tests = OFFICIAL_MEDIMASTER_PRICE_LIST.flatMap(entry => {
    const key = entry.productName.trim().toLowerCase();
    const code = "MM-" + entry.sn;
    if (names.has(key) || codes.has(code)) return [];
    names.add(key);
    return [{
      branchId, code, name: entry.productName.trim(),
      department: categories[entry.category] ?? entry.category,
      pricePaisa: BigInt(Math.round(entry.rate * 100)),
      sampleType: entry.sampleType, unit: entry.unit,
    }];
  });
  return db.labTest.createMany({ data: tests, skipDuplicates: true });
}
