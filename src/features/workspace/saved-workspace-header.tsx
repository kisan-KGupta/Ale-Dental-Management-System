"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { AppointmentNotificationBell } from "./appointment-requests";
import { useIsInsideUnifiedShell } from "./unified-shell-context";
import "./saved-workspace-header.css";

const links = [
  { label: "Dashboard", href: "/app/live-dashboard", permission: "patients.read" },
  { label: "Patients", href: "/app/live-patients", permission: "patients.read" },
  { label: "Doctors", href: "/app/live-doctors", permission: "patients.read" },
  { label: "Appointments", href: "/app/live-appointments", permission: "appointments.read" },
  { label: "Calendar", href: "/app/live-calendar", permission: "appointments.read" },
  { label: "Lab Report Print", href: "/app/live-lab/reports", permission: "lab.read" },
  { label: "Lab", href: "/app/live-lab", permission: "lab.read" },
  { label: "Visits", href: "/app/live-visits", permission: "clinical.read" },
  { label: "Billing", href: "/app/live-billing", permission: "billing.read" },
  { label: "Reports", href: "/app/live-reports", permission: "reports.read" },
  { label: "Manage staff", href: "/app/live-staff", permission: "staff.manage" },
  { label: "Branches", href: "/app/live-branches", permission: "settings.manage" },
];

export function SavedWorkspaceHeader({ permissions, onError, branchId }: { permissions: string[]; onError?: (message: string) => void; branchId?: string }) {
  const isInside = useIsInsideUnifiedShell();
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  if (isInside) return null;
  const allowed = new Set(permissions);

  async function signOut() {
    setSigningOut(true);
    try {
      const result = await authClient.signOut();
      if (result.error) throw new Error("Sign-out failed. Try again.");
      router.replace("/login");
    } catch {
      onError?.("Sign-out failed. Try again.");
      setSigningOut(false);
    }
  }

  return <header className="live-patients-bar saved-workspace-header">
    <Link className="live-patients-brand" href="/app/live-dashboard">Ale Dental</Link>
    <nav aria-label="Persistent workspace navigation">
      {links.filter((item) => allowed.has(item.permission)).map((item) => <Link key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined}>{item.label}</Link>)}
    </nav>
    <div className="saved-workspace-account-actions">{allowed.has("appointments.write") && <AppointmentNotificationBell key={branchId ?? "all"} branchId={branchId} />}<button type="button" disabled={signingOut} onClick={() => void signOut()}>{signingOut ? "Signing out…" : "Sign out"}</button></div>
  </header>;
}
