"use client";
import { Sun, Moon } from "lucide-react";
export function ThemeToggle() {
  return (
    <button
      type="button"
      className="ale-theme-toggle no-print"
      aria-label="Switch light or dark mode"
      title="Switch light or dark mode"
      onClick={() => {
        const root = document.documentElement;
        root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
        try {
          localStorage.setItem("ale-theme", root.dataset.theme);
        } catch {
          /* The preference lasts for this page. */
        }
      }}
    >
      <Sun size={18} />
      <Moon size={18} />
    </button>
  );
}
