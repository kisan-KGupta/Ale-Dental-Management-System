"use client";

import React from "react";
import { useLanguage } from "./language-context";
import { Globe } from "lucide-react";
import "./language-toggle.css";

export function LanguageToggle({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  const { language, setLanguage } = useLanguage();

  return (
    <div className={`lang-toggle-wrapper ${compact ? "compact" : ""} ${className}`} role="group" aria-label="Language selection">
      <Globe size={compact ? 13 : 15} className="lang-globe-icon" aria-hidden="true" />
      <button
        type="button"
        className={`lang-option-btn ${language === "en" ? "active" : ""}`}
        onClick={() => setLanguage("en")}
        aria-pressed={language === "en"}
        title="Switch to English"
      >
        EN
      </button>
      <span className="lang-divider" aria-hidden="true">|</span>
      <button
        type="button"
        className={`lang-option-btn ${language === "ne" ? "active" : ""}`}
        onClick={() => setLanguage("ne")}
        aria-pressed={language === "ne"}
        title="नेपालीमा बदल्नुहोस्"
      >
        नेपाली
      </button>
    </div>
  );
}
