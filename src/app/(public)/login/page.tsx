import type { Metadata } from "next";
import { StaffLogin } from "@/features/workspace/staff-login";
export const metadata: Metadata = { title: "Staff workspace" };
export default async function StaffEntryPage({
  searchParams,
}: { searchParams: Promise<{ password?: string; demo?: string; next?: string }> }) {
  const { password, demo, next } = await searchParams;
  return <StaffLogin passwordReady={password === "ready"} showDemo={demo === "1"} next={next} />;
}
