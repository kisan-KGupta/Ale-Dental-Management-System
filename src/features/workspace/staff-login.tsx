"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { demoRoles, type RoleId } from "@/data/fixtures/workspace";
import { useDemoSession } from "@/features/workspace/demo-session";
import { authClient } from "@/lib/auth-client";
import { staffReturnPath } from "@/lib/staff-return-path";
import "./workspace.css";

export function StaffLogin({ passwordReady = false, showDemo = false, next }: { passwordReady?: boolean; showDemo?: boolean; next?: string }) {
  const [role, setRole] = useState<RoleId>("super");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signInError, setSignInError] = useState("");
  const [signingIn, setSigningIn] = useState(false);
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
        <p>Sign in with your individual staff account.</p>
        {passwordReady && <p role="status" className="real-login-success">Password saved. Sign in with your staff email.</p>}
        <form
          className="real-login-form"
          onSubmit={async (event) => {
            event.preventDefault();
            setSignInError("");
            setSigningIn(true);
            try {
              const result = await authClient.signIn.email({ email, password });
              if (result.error) {
                setSignInError(result.error.status === 429
                  ? "Too many sign-in attempts. Please wait and try again."
                  : "Sign-in failed. Check your email and password.");
                return;
              }
              router.push(staffReturnPath(next));
            } catch {
              setSignInError("Could not reach the sign-in service. Try again.");
            } finally {
              setSigningIn(false);
            }
          }}
        >
          <label>
            Staff email
            <input
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>
          {signInError && <p role="alert" className="real-login-error">{signInError}</p>}
          <button className="button" type="submit" disabled={signingIn}>
            {signingIn ? "Signing in…" : "Sign in"}
          </button>
        </form>
        {showDemo && <><div className="login-mode-divider"><span>Frontend preview</span></div>
        <p>Choose a sample account to explore the full dashboard preview.</p>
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
        </>}
        <details className="login-help">
          <summary>About staff access</summary>
          <p>
            Saved records require an individual staff account. The server checks
            its role and branch on each request. The sample role picker is only
            for exploring the frontend preview.
          </p>
        </details>
      </div>
    </section>
  );
}
