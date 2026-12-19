import {loadSystemSettings} from "@/server/settings/settings";
import { HomePageClient } from "@/components/public/home-page-client";

export const dynamic = "force-dynamic";

import { prisma } from "@/server/db/prisma";
import { readOperations } from "@/server/operations/store";
import type { PublicDoctorProfile } from "@/components/public/meet-our-dentists";

export default async function HomePage() {
  const publicBranch = { active: true, publicListed: true };
  let doctors: PublicDoctorProfile[] = [];
  try {
    const [rows, store] = await Promise.all([
      prisma.doctorDirectory.findMany({
        where: { active: true, branches: { some: { branch: publicBranch } } },
        select: {
          id: true,
          fullName: true,
          specialty: true,
          qualifications: true,
          licenseNumber: true,
          branches: { where: { branch: publicBranch }, select: { branch: { select: { name: true } } } },
        },
        orderBy: { fullName: "asc" },
      }),
      readOperations(),
    ]);
    doctors = rows.map(row => {
      const profile = store.doctorPortfolios[row.id];
      return {
        id: row.id,
        name: row.fullName,
        specialty: row.specialty,
        qualifications: row.qualifications,
        licenseNumber: row.licenseNumber,
        branches: row.branches.map(item => item.branch.name),
        description: profile?.description ?? "",
        services: profile?.services ?? "",
        photo: profile?.photo ?? "",
        experience: profile?.experience ?? "",
        verificationStatus: profile?.verificationStatus ?? "PENDING",
        languages: profile?.languages ?? "",
        availableDays: profile?.availableDays ?? "",
        consultationHours: profile?.consultationHours ?? "",
        showOnWebsite: profile?.showOnWebsite ?? true,
        featureOnHomepage: profile?.featureOnHomepage ?? false,
      };
    });
  } catch { console.error("Public doctor directory could not be loaded."); }
  const {clinic:{landingTitle,landingIntro,landingServices}}=await loadSystemSettings();
  return <HomePageClient landing={{landingTitle,landingIntro,landingServices}} doctors={doctors} />;
}
