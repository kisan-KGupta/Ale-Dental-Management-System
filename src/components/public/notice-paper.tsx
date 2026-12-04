"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import type { NoticeItem } from "@/data/contracts/notices";
import "./public-notice-popup.css";

export function NoticePaper({
  notice,
  onDismiss,
}: {
  notice: NoticeItem;
  onDismiss: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const sheet = dialog.current;
    sheet?.showModal();
    return () => sheet?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="notice-paper"
      aria-labelledby="paper-title"
      onCancel={onDismiss}
      onClick={(event) => {
        if (event.target === dialog.current) onDismiss();
      }}
    >
      <article>
        <header>
          <strong>Ale Dental</strong>
          <button aria-label="Close notice" onClick={onDismiss}>
            <X size={22} />
          </button>
        </header>
        <p className="paper-label">Notice</p>
        <time dateTime={notice.publishedAt}>
          {new Date(notice.publishedAt).toLocaleDateString("en-GB", {
            dateStyle: "long",
            timeZone: "Asia/Kathmandu",
          })}
        </time>
        <h2 id="paper-title">{notice.title}</h2>
        <p className="paper-copy">{notice.content}</p>
        <footer>
          <span>
            {notice.authorName || "Ale Dental"}
            <br />
            {notice.scope === "GLOBAL" ? "All clinics" : notice.branchName}
          </span>
          <button onClick={onDismiss}>Close notice</button>
        </footer>
      </article>
    </dialog>
  );
}
