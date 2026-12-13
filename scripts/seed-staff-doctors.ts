import "dotenv/config";
import { prisma } from "../src/server/db/prisma";
import { seedDoctorRoster } from "../prisma/client-foundation-seed";

seedDoctorRoster(prisma)
  .catch(error => { console.error(error); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
