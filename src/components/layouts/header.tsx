"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/brand/logo";
import { Icon } from "@/components/ui/icon";

const links = [
  ["/", "Home"],
  ["/services", "Our services"],
  ["/branches", "Our branches"],
  ["/about", "About us"],
  ["/contact", "Contact"],
];

export function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="site-announcement">
        <div className="container announcement-inner">
          <span className="announcement-pill">
            <span className="live-dot" /> Ale Dental · Website preview
          </span>
          <span className="announcement-text">
            Explore our care · Request a visit · Clinic details pending confirmation
          </span>
          <Link href="/login" className="announcement-link">
            Admin Login 🔒
          </Link>
        </div>
      </div>
      <header className="site-header">
        <div className="container header-inner">
          <Logo />
          <nav className="desktop-nav" aria-label="Main navigation">
            {links.map(([href, label]) => (
              <Link
                href={href}
                key={href}
                aria-current={pathname === href ? "page" : undefined}
              >
                {label}
              </Link>
            ))}
          </nav>
          <div className="header-actions">
            <Link
              href="/login"
              className="button button-outline button-small header-staff-btn"
              title="Doctor & Staff Workspace"
            >
              <Icon name="shield" size={15} /> Staff Portal
            </Link>
            <Link href="/book" className="button button-small header-cta">
              Online Appointment <Icon name="outward" size={17} />
            </Link>
          </div>
          <button
            className="menu-button"
            aria-label={open ? "Close navigation" : "Open navigation"}
            aria-expanded={open}
            aria-controls="mobile-navigation"
            onClick={() => setOpen(!open)}
          >
            <Icon name={open ? "close" : "menu"} />
          </button>
        </div>
        {open && (
          <nav
            id="mobile-navigation"
            className="mobile-nav"
            aria-label="Mobile navigation"
            onKeyDown={(event) => {
              if (event.key === "Escape") setOpen(false);
            }}
          >
            {links.map(([href, label]) => (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                aria-current={pathname === href ? "page" : undefined}
              >
                {label}
                <Icon name="arrow" size={16} />
              </Link>
            ))}
            <Link
              href="/login"
              className="button button-outline"
              onClick={() => setOpen(false)}
              style={{ marginTop: "12px", justifyContent: "center" }}
            >
              <Icon name="shield" size={16} /> Staff & Doctor Portal
            </Link>
            <Link
              href="/book"
              className="button"
              onClick={() => setOpen(false)}
              style={{ justifyContent: "center" }}
            >
              Request a visit <Icon name="outward" />
            </Link>
          </nav>
        )}
      </header>
    </>
  );
}
