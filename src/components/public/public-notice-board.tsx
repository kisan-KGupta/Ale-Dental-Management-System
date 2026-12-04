"use client";

import { useState, useEffect } from "react";
import { Calendar, ChevronRight } from "lucide-react";
import type { NoticeItem } from "@/data/contracts/notices";
import { NoticePaper } from "./notice-paper";
import "./public-notice-board.css";

export function PublicNoticeBoard({ branchId }: { branchId?: string }) {
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedNotice, setSelectedNotice] = useState<NoticeItem | null>(null);

  useEffect(() => {
    async function fetchNotices() {
      try {
        setLoading(true);
        const url = branchId ? `/api/public/notices?branchId=${encodeURIComponent(branchId)}` : "/api/public/notices";
        const res = await fetch(url, { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (data.enabled !== false && Array.isArray(data.notices)) {
            setNotices(data.notices);
          }
        }
      } catch (err) {
        console.error("Failed to load public notices:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchNotices();
  }, [branchId]);

  if (loading || notices.length === 0) {
    return null;
  }

  return (
    <section className="notice-board-section" id="notice-board">
      <div className="notice-board-container">
        <div className="notice-board-header">
          <h2>Notice board</h2>
        </div>

        <div className="notice-grid">
          {notices.map((notice) => (
            <article
              key={notice.id}
              className={`notice-card ${notice.isImportant ? "is-important" : ""}`}
            >
              <div>
                <div className="notice-card-top">
                  <div className="notice-card-date">
                    <Calendar size={13} />
                    <span>
                      {new Date(notice.publishedAt).toLocaleDateString("en-NP", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  </div>

                  <div className="notice-pill-group">
                    {notice.isImportant && (
                      <span className="notice-pill important">Important</span>
                    )}
                    <span className="notice-pill scope">
                      {notice.scope === "GLOBAL" ? "All Clinics" : notice.branchName || "Branch"}
                    </span>
                  </div>
                </div>

                <h3>{notice.title}</h3>
                <p className="notice-card-snippet">{notice.content}</p>
              </div>

              <button
                type="button"
                className="notice-read-more-btn"
                onClick={() => setSelectedNotice(notice)}
              >
                <span>Read Full Notice</span>
                <ChevronRight size={15} />
              </button>
            </article>
          ))}
        </div>
      </div>

      {selectedNotice && <NoticePaper notice={selectedNotice} onDismiss={() => setSelectedNotice(null)} />}
    </section>
  );
}
