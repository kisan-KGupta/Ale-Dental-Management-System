import type { Metadata } from "next";
import { StaffLogin } from "@/features/workspace/staff-login";

export const metadata: Metadata = { title: "Admin & Staff Login" };

export default async function AdminLoginPage({
  searchParams,
}: { searchParams: Promise<{ password?: string; next?: string }> }) {
  const { password, next } = await searchParams;
  return <StaffLogin passwordReady={password === "ready"} showDemo={false} next={next} />;
}
