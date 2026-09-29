import type { Metadata } from "next";
import { StaffLogin } from "@/features/workspace/staff-login";
export const metadata: Metadata = { title: "Staff workspace" };
export default function StaffEntryPage() {
  return <StaffLogin />;
}
