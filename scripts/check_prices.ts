import { prisma } from "../src/server/db/prisma";

async function main() {
  const branches = await prisma.branch.findMany({ select: { id: true, name: true, code: true } });
  console.log("Branches:", branches);

  const services = await prisma.service.findMany({ select: { id: true, name: true, code: true, active: true } });
  console.log("Services count:", services.length);
  console.log("Services sample:", services.slice(0, 5));

  const branchPrices = await prisma.branchPrice.findMany();
  console.log("Branch prices count:", branchPrices.length);
  console.log("Branch prices:", branchPrices);
}

main().catch(console.error).finally(() => prisma.$disconnect());
