"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { demoRoles, type RoleId } from "@/data/fixtures/workspace";

interface DemoSession {
  role: RoleId | null;
  branch: string;
  signIn: (role: RoleId) => void;
  signOut: () => void;
  setBranch: (branch: string) => void;
}
const Session = createContext<DemoSession | null>(null);

export function DemoSessionProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<RoleId | null>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("ale_demo_role") as RoleId | null;
      if (saved && demoRoles[saved]) return saved;
    }
    return "super";
  });
  const [branch, changeBranch] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("ale_demo_branch");
      if (saved) return saved;
    }
    return "all";
  });
  const signIn = (selected: RoleId) => {
    setRole(selected);
    const selectedBranch = demoRoles[selected].branch;
    changeBranch(selectedBranch);
    if (typeof window !== "undefined") {
      localStorage.setItem("ale_demo_role", selected);
      localStorage.setItem("ale_demo_branch", selectedBranch);
    }
  };
  const signOut = () => {
    setRole(null);
    changeBranch("all");
    if (typeof window !== "undefined") {
      localStorage.removeItem("ale_demo_role");
      localStorage.removeItem("ale_demo_branch");
    }
  };
  return (
    <Session.Provider
      value={{
        role,
        branch:
          role && !demoRoles[role].central ? demoRoles[role].branch : branch,
        signIn,
        signOut,
        setBranch: changeBranch,
      }}
    >
      {children}
    </Session.Provider>
  );
}

export function useDemoSession() {
  const value = useContext(Session);
  if (!value) throw new Error("Demo session provider is missing.");
  return value;
}
