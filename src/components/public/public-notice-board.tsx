"use client";

import { useState, useEffect } from "react";
import { Bell, Calendar, ChevronRight, X, AlertTriangle, ShieldCheck } from "lucide-react";
import type { NoticeItem } from "@/data/contracts/notices";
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
          <div className="notice-badge">
            <Bell size={15} />
            <span>Official Announcements</span>
          </div>
          <h2>Notice Board &amp; Updates</h2>
          <p>Important patient advisories, community camps, holiday schedules, and clinic updates.</p>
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

      {/* DETAIL MODAL */}
      {selectedNotice && (
        <div
          className="notice-modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedNotice(null)}
        >
          <div
            className="notice-modal-content"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="notice-modal-close"
              onClick={() => setSelectedNotice(null)}
              aria-label="Close notice details"
            >
              <X size={18} />
            </button>

            <div className="notice-modal-meta">
              <span className="notice-pill scope">
                {selectedNotice.scope === "GLOBAL" ? "All Clinics" : selectedNotice.branchName || "Branch"}
              </span>
              {selectedNotice.isImportant && (
                <span className="notice-pill important">Priority Notice</span>
              )}
              <span>
                Published:{" "}
                {new Date(selectedNotice.publishedAt).toLocaleDateString("en-NP", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </span>
            </div>

            <h3 className="notice-modal-title">{selectedNotice.title}</h3>

            <div className="notice-modal-body">{selectedNotice.content}</div>

            <div className="notice-modal-footer">
              <span>Published by {selectedNotice.authorName || "Ale Dental Administration"}</span>
              <button
                type="button"
                className="button secondary"
                onClick={() => setSelectedNotice(null)}
                style={{ padding: "6px 14px", fontSize: "0.85rem" }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
