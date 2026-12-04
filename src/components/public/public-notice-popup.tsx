"use client";

import { useState, useEffect } from "react";
import { NoticePaper } from "./notice-paper";
import type { NoticeItem } from "@/data/contracts/notices";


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

  return <NoticePaper notice={popupNotice} onDismiss={handleDismiss} />;
}
