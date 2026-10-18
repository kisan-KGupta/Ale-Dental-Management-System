"use client";

import { createContext, useContext, type ReactNode } from "react";

export const UnifiedShellContext = createContext<boolean>(false);

export function UnifiedShellProvider({ children }: { children: ReactNode }) {
  return (
    <UnifiedShellContext.Provider value={true}>
      {children}
    </UnifiedShellContext.Provider>
  );
}

export function useIsInsideUnifiedShell(): boolean {
  return useContext(UnifiedShellContext);
}
