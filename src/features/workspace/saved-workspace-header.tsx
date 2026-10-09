"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import "./saved-workspace-header.css";

const links = [
  { label: "Dashboard", href: "/app/live-dashboard", permission: "patients.read" },
  { label: "Patients", href: "/app/live-patients", permission: "patients.read" },
  { label: "Appointments", href: "/app/live-appointments", permission: "appointments.read" },
  { label: "Visits", href: "/app/live-visits", permission: "clinical.read" },
  { label: "Billing", href: "/app/live-billing", permission: "billing.read" },
  { label: "Reports", href: "/app/live-reports", permission: "reports.read" },
  { label: "Manage staff", href: "/app/live-staff", permission: "staff.manage" },
];

export function SavedWorkspaceHeader({ permissions, onError }: { permissions: string[]; onError?: (message: string) => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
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
    <button type="button" disabled={signingOut} onClick={() => void signOut()}>{signingOut ? "Signing out…" : "Sign out"}</button>
  </header>;
}
