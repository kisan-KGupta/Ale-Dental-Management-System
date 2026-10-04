import type { Metadata } from "next";
import { SetPasswordForm } from "@/features/workspace/set-password-form";

export const metadata: Metadata = { title: "Set staff password" };

export default async function SetupPasswordPage({
  searchParams,
}: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return <SetPasswordForm token={token ?? ""} />;
}
