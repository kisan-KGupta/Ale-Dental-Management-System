"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { demoRoles, type RoleId } from "@/data/fixtures/workspace";
import { useDemoSession } from "@/features/workspace/demo-session";
import "./workspace.css";

export function StaffLogin() {
  const [role, setRole] = useState<RoleId>("super");
  const router = useRouter();
  const session = useDemoSession();
  return (
    <section className="container staff-entry">
      <div className="staff-art">
        <span className="eyebrow light">ALE DENTAL WORKSPACE</span>
        <h1>
          Every branch.
          <br />
          One clearer view.
        </h1>
        <p>
          A shared space for patient care, daily appointments, and the work that
          keeps your clinics connected.
        </p>
        <div className="staff-flow">
          <span>
            <Icon name="calendar" />
            Your day, organised
          </span>
          <span>
            <Icon name="heart" />
            Your patients, connected
          </span>
          <span>
            <Icon name="shield" />
            Your branch, in focus
          </span>
        </div>
        <p className="staff-art-bottom">
          A little less admin. More room for care.
        </p>
      </div>
      <div className="staff-entry-copy">
        <span className="eyebrow">WELCOME TO YOUR WORKSPACE</span>
        <h2>Good to have you here.</h2>
        <p>Choose a sample account to explore the new dashboard.</p>
        <form
          className="demo-login-form"
          onSubmit={(event) => {
            event.preventDefault();
            session.signIn(role);
            router.push("/app");
          }}
        >
          <fieldset className="demo-role-grid">
            <legend>Explore as</legend>
            {(
              Object.entries(demoRoles) as [
                RoleId,
                (typeof demoRoles)[RoleId],
              ][]
            ).map(([id, account]) => (
              <label key={id} className={role === id ? "selected" : ""}>
                <input
                  type="radio"
                  name="role"
                  value={id}
                  checked={role === id}
                  onChange={() => setRole(id)}
                />
                <strong>{account.title}</strong>
                <span>
                  {account.central ? "All branches" : "Butwal branch"}
                </span>
              </label>
            ))}
          </fieldset>
          <div className="selected-account">
            <span className="ws-avatar">
              {demoRoles[role].name.slice(0, 1)}
            </span>
            <div>
              <strong>{demoRoles[role].name}</strong>
              <small>{demoRoles[role].description}</small>
            </div>
          </div>
          <button className="button" type="submit">
            Enter demo workspace <Icon name="arrow" />
          </button>
        </form>
        <p className="demo-login-note">
          <Icon name="shield" size={15} />
          Demo access only. No password, authentication, or real patient data.
          Refreshing signs you out.
        </p>
        <details className="login-help">
          <summary>How will real sign-in work?</summary>
          <p>
            Staff will use individual invited accounts. The backend will
            determine their role and branch, enforce permissions, and support
            password recovery. Role selection is a preview tool only.
          </p>
        </details>
      </div>
    </section>
  );
}
