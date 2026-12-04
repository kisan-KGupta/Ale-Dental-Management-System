import { HomePageClient } from "@/components/public/home-page-client";

export const dynamic = "force-dynamic";

import { prisma } from "@/server/db/prisma";
import { readOperations } from "@/server/operations/store";
import type { PublicDoctorProfile } from "@/components/public/public-landing-enhancements";

export default async function HomePage() {
  const publicBranch = { active: true, publicListed: true };
  let doctors: PublicDoctorProfile[] = [];
  try {
    const [rows, store] = await Promise.all([
      prisma.doctorDirectory.findMany({ where: { active: true, branches: { some: { branch: publicBranch } } },
        select: { id: true, fullName: true, specialty: true, qualifications: true, branches: { where: { branch: publicBranch }, select: { branch: { select: { name: true } } } } },
        orderBy: { fullName: "asc" } }),
      readOperations(),
    ]);
    doctors = rows.map(row => {
      const profile = store.doctorPortfolios[row.id];
      return { id: row.id, name: row.fullName, specialty: row.specialty, qualifications: row.qualifications, branches: row.branches.map(item => item.branch.name),
        description: profile?.description ?? "", services: profile?.services ?? "", photo: profile?.photo ?? "" };
    });
  } catch { console.error("Public doctor directory could not be loaded."); }
  return <HomePageClient doctors={doctors} />;
}
