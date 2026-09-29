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
  const [role, setRole] = useState<RoleId | null>(null);
  const [branch, changeBranch] = useState("all");
  const signIn = (selected: RoleId) => {
    setRole(selected);
    changeBranch(demoRoles[selected].branch);
  };
  const signOut = () => {
    setRole(null);
    changeBranch("all");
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
