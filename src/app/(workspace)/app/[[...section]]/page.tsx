import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/server/auth/auth";
import { Workspace } from "@/features/workspace/workspace";
import type { WorkspaceSection } from "@/data/fixtures/workspace";

export const metadata: Metadata = { title: "Clinic workspace" };
const sections: WorkspaceSection[] = [
  "overview",
  "patients",
  "appointments",
  "billing",
  "reports",
  "settings",
  "org-units",
  "system-security",
  "user-management",
  "followups",
  "prescriptions",
  "services-mgmt",
  "expenses",
];

export default async function WorkspacePage({
  params,
  searchParams,
}: {
  params: Promise<{ section?: string[] }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { section } = await params;
  const selected = section?.[0] || "overview";
  if (
    (section?.length ?? 0) > 1 ||
    !sections.includes(selected as WorkspaceSection)
  )
    notFound();
  if (selected === "overview" && await auth.api.getSession({ headers: await headers() })) {
    redirect("/app/live-dashboard");
  }
  if (selected === "appointments" && await auth.api.getSession({ headers: await headers() })) {
    redirect("/app/live-appointments");
  }
  if (selected === "reports" && await auth.api.getSession({ headers: await headers() })) {
    redirect("/app/live-reports");
  }
  if (selected === "settings" && await auth.api.getSession({ headers: await headers() })) {
    redirect("/app/live-settings");
  }
  const query = (await searchParams).q || "";
  return (
    <Workspace
      key={`${selected}:${query}`}
      section={selected as WorkspaceSection}
      initialQuery={query}
    />
  );
}
