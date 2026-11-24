"use client";

import { useState, useEffect } from "react";
import { X, Bell, Sparkles } from "lucide-react";
import type { NoticeItem } from "@/data/contracts/notices";
import "./public-notice-popup.css";

export function PublicNoticePopup({ branchId }: { branchId?: string }) {
  const [popupNotice, setPopupNotice] = useState<NoticeItem | null>(null);
  const [visible, setVisible] = useState<boolean>(false);

  useEffect(() => {
    async function checkPopup() {
      try {
        const url = branchId ? `/api/public/notices?branchId=${encodeURIComponent(branchId)}` : "/api/public/notices";
        const res = await fetch(url, { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (data.enabled !== false && data.popupNotice) {
            const notice: NoticeItem = data.popupNotice;
            // Check session storage to avoid spamming the visitor repeatedly
            const dismissedKey = `ale_notice_dismissed_${notice.id}`;
            const isDismissed = typeof window !== "undefined" && window.sessionStorage.getItem(dismissedKey);

            if (!isDismissed) {
              setPopupNotice(notice);
              // Slight delay so landing page loads gracefully first
              setTimeout(() => setVisible(true), 600);
            }
          }
        }
      } catch (err) {
        console.error("Failed to check notice popup:", err);
      }
    }
    checkPopup();
  }, [branchId]);

  function handleDismiss() {
    if (popupNotice) {
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(`ale_notice_dismissed_${popupNotice.id}`, "true");
      }
    }
    setVisible(false);
  }

  if (!visible || !popupNotice) {
    return null;
  }

  return (
    <div className="notice-popup-overlay" role="dialog" aria-modal="true" onClick={handleDismiss}>
      <div className="notice-popup-card" onClick={(e) => e.stopPropagation()}>
        <div className="notice-popup-header">
          <div className="notice-popup-badge-group">
            <span className="notice-popup-badge">Notice</span>
            <span style={{ fontSize: "0.85rem", fontWeight: 600 }}>Ale Dental Announcement</span>
          </div>
          <button
            type="button"
            className="notice-popup-close-btn"
            onClick={handleDismiss}
            aria-label="Close notice"
          >
            <X size={20} />
          </button>
        </div>

        <div className="notice-popup-body">
          <h3 className="notice-popup-title">{popupNotice.title}</h3>
          <p className="notice-popup-text">{popupNotice.content}</p>
        </div>

        <div className="notice-popup-footer">
          <span>{popupNotice.scope === "GLOBAL" ? "All Clinics" : popupNotice.branchName || "Branch Notice"}</span>
          <button type="button" className="notice-popup-dismiss-btn" onClick={handleDismiss}>
            Close &amp; Continue
          </button>
        </div>
      </div>
    </div>
  );
}
