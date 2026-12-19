"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type ReactNode, type ComponentType } from "react";
import {
  Building2,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronDown,
  ChevronRight,
  ClipboardPlus,
  Printer,
  Clock,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Bell,
  Boxes,
  ClipboardCheck,
  ContactRound,
  ReceiptText,
  Stethoscope,
  UserCog,
  Users,
  X,
  Settings,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { authClient } from "@/lib/auth-client";
import {ThemeToggle} from "@/components/theme-toggle";
import { LanguageToggle } from "@/lib/i18n/language-toggle";
import { useLanguage } from "@/lib/i18n/language-context";
import { NotificationSoundButton } from "./notification-sound";
import { AppointmentNotificationBell } from "./appointment-requests";
import { PrescriptionNotificationBell } from "./prescription-dispense-notifications";
import { UnifiedShellProvider } from "./unified-shell-context";
import "./workspace.css";
import "./unified-shell.css";

export type NavItem = {
  name: string;
  href: string;
  icon: ComponentType<{ size?: number; className?: string }>;
  permission?: string;
  badgeCount?: number;
};

export type NavGroup = {
  id: string;
  label: string;
  items: NavItem[];
};

export const WORKSPACE_NAV_GROUPS: NavGroup[] = [
  {
    id: "core",
    label: "Overview",
    items: [
      { name: "Dashboard", href: "/app/live-dashboard", icon: LayoutDashboard },
    ],
  },
  {
    id: "clinical",
    label: "Clinic",
    items: [
      { name: "Patients", href: "/app/live-patients", icon: Users, permission: "patients.read" },
      { name: "Appointments", href: "/app/live-appointments", icon: Clock, permission: "appointments.read" },
      { name: "Calendar", href: "/app/live-calendar", icon: CalendarDays, permission: "appointments.read" },
      { name: "Doctors", href: "/app/live-doctors", icon: Stethoscope, permission: "patients.read" },
      { name: "Portfolios", href: "/app/live-portfolios", icon: ContactRound, permission: "patients.read" },
      { name: "Visits", href: "/app/live-visits", icon: Stethoscope, permission: "clinical.read" },
      { name: "Follow-ups", href: "/app/live-follow-ups", icon: CalendarDays, permission: "clinical.read" },
      { name: "Notify", href: "/app/live-notify", icon: Bell, permission: "patients.write" },
    ],
  },
  {
    id: "diagnostics",
    label: "Laboratory",
    items: [
      { name: "Lab Report Print", href: "/app/live-lab/reports", icon: Printer, permission: "lab.read" },
      { name: "Lab", href: "/app/live-lab", icon: ClipboardPlus, permission: "lab.read" },
    ],
  },
  {
    id: "finance",
    label: "Finance",
    items: [
      { name: "Billing", href: "/app/live-billing", icon: ReceiptText, permission: "billing.read" },
    ],
  },
  {
    id: "admin",
    label: "Administration",
    items: [
      { name: "Reports", href: "/app/live-reports", icon: ChartNoAxesCombined, permission: "reports.read" },
      { name: "System Settings", href: "/app/live-settings", icon: Settings, permission: "settings.manage" },
      { name: "Manage staff", href: "/app/live-staff", icon: UserCog, permission: "staff.manage" },
      { name: "Attendance", href: "/app/live-attendance", icon: ClipboardCheck, permission: "staff.manage" },
      { name: "Branches", href: "/app/live-branches", icon: Building2, permission: "settings.manage" },
      { name: "Expenses", href: "/app/live-expenses", icon: ReceiptText, permission: "inventory.super" },
      { name: "Inventory", href: "/app/live-inventory", icon: Boxes, permission: "inventory.super" },
    ],
  },
];

export interface UnifiedWorkspaceShellProps {
  children: ReactNode;
  title: string;
  subtitle?: string;
  breadcrumb?: { label: string; href?: string }[];
  actions?: ReactNode;
  permissions?: string[];
  branches?: { id: string; name: string; code?: string }[];
  currentBranchId?: string | null;
  onBranchChange?: (branchId: string) => void;
  isCentral?: boolean;
  viewer?: { name: string; role?: { name: string } | string };
  error?: string;
  notice?: string;
  pendingCount?: number;
  hidePageHeader?: boolean;
}

const initials = (name?: string) => {
  if (!name) return "AD";
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
};

export function UnifiedWorkspaceShell({
  children,
  title,
  subtitle,
  breadcrumb = [],
  actions,
  permissions = [],
  branches = [],
  currentBranchId,
  onBranchChange,
  isCentral = false,
  viewer,
  error,
  notice,
  pendingCount = 0,
  hidePageHeader = false,
}: UnifiedWorkspaceShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarHidden, setSidebarHidden] = useState(false);
  function toggleSidebar() {
    const hidden = !sidebarHidden;
    setSidebarHidden(hidden);
  }
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const sidebar = sidebarRef.current;
    const focusable = () => Array.from(sidebar?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), select') ?? []).filter((node) => node.getClientRects().length > 0);
    focusable()[0]?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
        menuButtonRef.current?.focus();
      }
      if (event.key === "Tab" && window.matchMedia("(max-width: 1024px)").matches) {
        const nodes = focusable();
        const first = nodes[0], last = nodes[nodes.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [mobileMenuOpen]);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const [, startBranchChange] = useTransition();

  // Collapsible groups state
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const { t, language } = useLanguage();

  const getLocalizedNavName = (name: string) => {
    switch (name) {
      case "Dashboard": return t.dashboard;
      case "Patients": return t.patients;
      case "Appointments": return t.appointments;
      case "Calendar": return t.calendar;
      case "Doctors": return t.doctors;
      case "Visits": return t.visits;
      case "Lab": return t.lab;
      case "Billing": return t.billing;
      case "Reports": return t.reports;
      case "System Settings": return language === "ne" ? "सिस्टम सेटिङ्स" : "System Settings";
      case "Manage staff": return t.staff;
      case "Branches": return t.branches;
      default: return name;
    }
  };

  const getLocalizedGroupLabel = (id: string, defaultLabel: string) => {
    if (language !== "ne") return defaultLabel;
    switch (id) {
      case "core": return "सिंहावलोकन";
      case "clinical": return "क्लिनिकल सेवा";
      case "diagnostics": return "दन्त प्रयोगशाला";
      case "finance": return "बिलिङ तथा वित्त";
      case "admin": return "प्रशासनिक व्यवस्थापन";
      default: return defaultLabel;
    }
  };

  const toggleGroup = (groupId: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const allowedPermissions = new Set(permissions);
  const roleName = typeof viewer?.role === "string" ? viewer.role : viewer?.role?.name ?? (isCentral ? "Central Admin" : "Staff");

  const filterNavItems = (items: NavItem[]) =>
    items.filter((item) => item.permission === "inventory.super" ? (isCentral && roleName === "Super Admin") : (!item.permission || allowedPermissions.has(item.permission)));

  const visibleGroups = WORKSPACE_NAV_GROUPS.map((group) => ({
    ...group,
    items: filterNavItems(group.items),
  })).filter((group) => group.items.length > 0);


  const selectedBranch = branches.find((b) => b.id === currentBranchId);
  const requiresBranch = ["/app/live-billing", "/app/live-appointments", "/app/live-lab","/app/live-lab/reports"].includes(pathname);
  const networkOnly = pathname === "/app/live-branches" || pathname.startsWith("/app/live-patients/");
  const workspaceTitle = selectedBranch?.name ?? (isCentral ? "All branches" : (branches[0]?.name ?? "Assigned branch"));
  const userName = viewer?.name ?? "Ale Dental Staff";
  const scopedHref = (href: string) => isCentral && currentBranchId && !href.includes("?")
    ? `${href}?branchId=${encodeURIComponent(currentBranchId)}`
    : href;

  async function handleSignOut() {
    setSignOutError("");
    setSigningOut(true);
    try {
      const result = await authClient.signOut();
      if (result.error) throw new Error("Sign-out failed");
      router.replace("/login");
    } catch {
      setSigningOut(false);
      setSignOutError("Sign-out failed. Please try again.");
    }
  }

  function handleBranchSwitch(branchId: string) {
    if (onBranchChange) {
      onBranchChange(branchId);
    } else {
      startBranchChange(() => {
        const url = new URL(window.location.href);
        if (branchId) {
          url.searchParams.set("branchId", branchId);
        } else {
          url.searchParams.delete("branchId");
        }
        router.replace(`${url.pathname}${url.search}`);
      });
    }
  }

  return (
    <UnifiedShellProvider>
      <div className={`workspace-shell unified-workspace-shell ${sidebarHidden ? "ws-sidebar-hidden" : ""} ${mobileMenuOpen ? "ws-menu-open" : ""}`}>
        <a href="#workspace-main" className="skip-link">Skip to workspace</a>

      {mobileMenuOpen && (
        <button
          className="ws-menu-backdrop"
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation backdrop"
        />
      )}

      {/* LEFT SIDEBAR */}
      <aside ref={sidebarRef} className="ws-sidebar" id="saved-workspace-navigation" aria-label="Saved workspace navigation">
        <div className="ws-sidebar-brand">
          <Logo light />
          <button
            type="button"
            className="ws-mobile-close ws-icon-button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation"
          >
            <X size={19} />
          </button>
        </div>

        <div className="ws-organisation">
          <span className="ws-org-icon"><Building2 size={18} /></span>
          <div>
            <strong>Ale Dental Network</strong>
            <small>{workspaceTitle} workspace</small>
          </div>
        </div>

        <span className="ws-nav-label">ENTERPRISE WORKSPACE</span>

        <nav aria-label="Persistent workspace navigation" className="ws-grouped-nav">
          {visibleGroups.map((group) => {
            const isCollapsed = !!collapsedGroups[group.id];
            return (
              <div key={group.id} className="ws-nav-section">
                <button
                  type="button"
                  className="ws-nav-group-header"
                  onClick={() => toggleGroup(group.id)}
                  aria-expanded={!isCollapsed}
                >
                  <span>{getLocalizedGroupLabel(group.id, group.label)}</span>
                  <ChevronDown size={14} className={`ws-chevron ${isCollapsed ? "ws-chevron-collapsed" : ""}`} />
                </button>
                {!isCollapsed && (
                  <div className="ws-nav-group-items">
                    {group.items.map((item) => {
                      const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.href}
                          href={scopedHref(item.href)}
                          aria-current={isActive ? "page" : undefined}
                          className={`ws-nav-link ${isActive ? "active" : ""}`}
                          onClick={() => setMobileMenuOpen(false)}
                        >
                          <Icon size={17} className="ws-nav-icon" />
                          <span>{getLocalizedNavName(item.name)}</span>
                          {item.name === "Appointments" && pendingCount > 0 && (
                            <span className="ws-nav-count" title={`${pendingCount} pending requests`}>
                              {pendingCount}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="ws-sidebar-bottom">
          <div className="ws-sidebar-tagline" title="Ale Dental">
            <span>Healthy Smiles.</span>
            <span>Happier Lives.</span>
          </div>

          <div className="ws-account">
            <span className="ws-avatar" aria-hidden="true">{initials(userName)}</span>
            <div className="ws-account-meta">
              <strong>{userName}</strong>
              <small>{roleName}</small>
            </div>
            <button
              type="button"
              className="ws-icon-button"
              aria-label="Log out"
              title="Log out"
              disabled={signingOut}
              onClick={() => void handleSignOut()}
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN LAYOUT */}
      <div className="ws-main">
        {process.env.NEXT_PUBLIC_DEMO_MODE === "true" && (
          <div className="ws-demo-banner" role="status">
            <span>TRAINING / DEMO ENVIRONMENT — Synthetic practice records only</span>
          </div>
        )}
        {/* TOPBAR */}
        <header className="ws-topbar saved-workspace-header" aria-label="Workspace header">
          <div className="ws-topbar-left">
            <button
              type="button"
              className="ws-mobile-open ws-icon-button"
              ref={menuButtonRef}
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open workspace navigation"
              aria-expanded={mobileMenuOpen}
              aria-controls="saved-workspace-navigation"
            >
              <Menu size={20} />
            </button>

            <button type="button" className="ws-sidebar-toggle ws-icon-button" aria-label={sidebarHidden ? "Show sidebar" : "Hide sidebar"} aria-expanded={!sidebarHidden} aria-controls="saved-workspace-navigation" onClick={toggleSidebar}>
              {sidebarHidden ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
            </button>
            <nav aria-label="Breadcrumb" className="ws-breadcrumb">
              <Link href="/app/live-dashboard" className="ws-breadcrumb-home" aria-label="Dashboard home">
                <Home size={15} />
              </Link>
              <ChevronRight size={13} className="ws-breadcrumb-sep" />
              {breadcrumb.map((crumb, idx) => (
                <span key={idx} className="ws-breadcrumb-crumb">
                  {crumb.href ? (
                    <Link href={crumb.href}>{crumb.label}</Link>
                  ) : (
                    <span>{crumb.label}</span>
                  )}
                  <ChevronRight size={13} className="ws-breadcrumb-sep" />
                </span>
              ))}
              <strong>{title}</strong>
            </nav>
          </div>

          <div className="ws-topbar-actions saved-workspace-account-actions">
            {/* Branch selector or badge */}
            {isCentral && branches.length > 0 && !networkOnly ? (
              <div className="ws-branch-picker" title="Switch active clinic branch">
                <Building2 size={15} />
                <select
                  aria-label="Dashboard branch scope"
                  value={currentBranchId ?? ""}
                  onChange={(e) => handleBranchSwitch(e.target.value)}
                >
                  {!requiresBranch && <option value="">All authorised branches</option>}
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <span className="ws-fixed-branch" title="Assigned branch">
                <Building2 size={14} />
                <span>{workspaceTitle}</span>
              </span>
            )}

            <NotificationSoundButton />
            {/* Appointment request bell */}
            {allowedPermissions.has("appointments.write") && (
              <AppointmentNotificationBell
                key={currentBranchId ?? "all"}
                branchId={currentBranchId ?? undefined}
              />
            )}

            {/* Prescription & Medicine Dispense Bell */}
            {(isCentral || roleName === "Receptionist") && !pathname.startsWith("/app/live-doctors") && <PrescriptionNotificationBell
              key={`dispense-${currentBranchId ?? "all"}`}
              branchId={currentBranchId ?? undefined}
            />}

            {/* Language Toggle */}
            <ThemeToggle/>
            <LanguageToggle compact />

            {/* User pill */}
            <div className="ws-user-pill" title={`${userName} (${roleName})`}>
              <span className="ws-avatar small" aria-hidden="true">{initials(userName)}</span>
              <span className="ws-pill-role">{roleName}</span>
            </div>

            {/* Direct sign-out button */}
            <button
              type="button"
              className="ws-signout-btn"
              disabled={signingOut}
              onClick={() => void handleSignOut()}
            >
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </header>

        {/* WORKSPACE CONTENT AREA */}
        <main id="workspace-main" className="ws-content">
          {signOutError && <p className="ws-alert ws-alert-error" role="alert">{signOutError}</p>}
          {/* Page Header */}
          {!hidePageHeader && <div className="ws-page-head">
            <div className="ws-page-title-group">
              <h1 className="ws-page-title-badge">{title}</h1>
              {subtitle && <p className="ws-page-subtitle">{subtitle}</p>}
            </div>
            {actions && <div className="ws-page-actions">{actions}</div>}
          </div>}

          {/* Feedback alerts */}
          {error && (
            <div className="ws-alert ws-alert-error" role="alert">
              <strong>Error:</strong> {error}
            </div>
          )}
          {notice && (
            <div className="ws-alert ws-alert-notice" role="status">
              {notice}
            </div>
          )}

          {/* Children views */}
          <div className="ws-page-body">
            {children}
          </div>
        </main>
      </div>
    </div>
    </UnifiedShellProvider>
  );
}
