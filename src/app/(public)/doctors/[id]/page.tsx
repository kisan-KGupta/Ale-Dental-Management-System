import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { readOperations } from "@/server/operations/store";
import { DoctorProfilePage } from "@/components/public/doctor-profile-page";
import type { PublicDoctorProfile } from "@/components/public/meet-our-dentists";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const row = await prisma.doctorDirectory.findFirst({
    where: { id, active: true },
    select: { fullName: true, specialty: true },
  });
  if (!row) return { title: "Doctor Profile" };
  return {
    title: row.specialty ? `${row.fullName} · ${row.specialty}` : row.fullName,
  };
}

export default async function PublicDoctorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const publicBranch = { active: true, publicListed: true };

  const [row, store] = await Promise.all([
    prisma.doctorDirectory.findFirst({
      where: { id, active: true },
      select: {
        id: true,
        fullName: true,
        specialty: true,
        qualifications: true,
        postGraduation: true,
        appointmentEligible: true,
        consultationAvailable: true,
        staffProfile: { select: { active: true, branchId: true, user: { select: { active: true } } } },
        licenseNumber: true,
        branches: {
          where: { branch: publicBranch },
          select: { branchId: true, branch: { select: { name: true } } },
        },
      },
    }),
    readOperations(),
  ]);

  if (!row?.branches.length) notFound();

  const profile = store.doctorPortfolios[row.id];
  if (profile?.showOnWebsite === false) notFound();

  const doctor: PublicDoctorProfile = {
    id: row.id,
    name: row.fullName,
    specialty: row.specialty,
    qualifications: row.qualifications,
    postGraduation: row.postGraduation,
    bookable: Boolean(row.appointmentEligible && row.consultationAvailable && row.staffProfile?.active &&
      row.staffProfile.user.active && row.branches.some(b => b.branchId === row.staffProfile?.branchId)),
    licenseNumber: row.licenseNumber,
    branches: row.branches.map((item) => item.branch.name),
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

  return <DoctorProfilePage doctor={doctor} />;
}
