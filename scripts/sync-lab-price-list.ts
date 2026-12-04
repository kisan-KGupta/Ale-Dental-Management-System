import "dotenv/config";
import { prisma } from "../src/server/db/prisma";
import { addMissingLabTests } from "../src/server/lab/branch-price-list";

async function sync() {
  const branches = await prisma.branch.findMany({ select: { id: true, code: true } });
  for (const branch of branches) {
    const result = await prisma.$transaction(tx => addMissingLabTests(tx, branch.id));
    console.info(branch.code, result.count, "missing catalogue entries added");
  }
}

sync().catch(error => { console.error(error); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
