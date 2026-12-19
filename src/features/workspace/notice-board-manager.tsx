"use client";
import {BsDate} from "@/components/bs-date";


import { useState, useEffect } from "react";
import {
  Bell,
  Plus,
  Edit2,
  Trash2,
  Globe,
  Building,
  CheckCircle2,
  AlertCircle,
  X,
  Eye,
  EyeOff,
} from "lucide-react";
import type { NoticeItem, NoticeFormInput } from "@/data/contracts/notices";
import "./notice-board-manager.css";

export function NoticeBoardManager({
  branchId,
  isCentral,
  canManage,
}: {
  branchId?: string;
  isCentral: boolean;
  canManage: boolean;
}) {
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Create / Edit modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingNotice, setEditingNotice] = useState<NoticeItem | null>(null);
  const [busy, setBusy] = useState(false);

  // Form fields
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [status, setStatus] = useState<"DRAFT" | "PUBLISHED" | "ARCHIVED">("DRAFT");
  const [isImportant, setIsImportant] = useState(false);
  const [showAsPopup, setShowAsPopup] = useState(false);
  const [scope, setScope] = useState<"GLOBAL" | "BRANCH">("GLOBAL");
  const [expiresAt, setExpiresAt] = useState("");

  async function loadNotices() {
    try {
      const url = branchId ? `/api/notices?branchId=${encodeURIComponent(branchId)}` : "/api/notices";
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error("Failed to load notices.");
      }
      const data = await res.json();
      setNotices(data.notices || []);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error loading notices.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    const url = branchId ? "/api/notices?branchId=" + encodeURIComponent(branchId) : "/api/notices";
    fetch(url, { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error("Failed to load notices.");
        return response.json();
      })
      .then(data => {
        setNotices(data.notices || []);
        setError("");
        setLoading(false);
      })
      .catch(error => {
        if (controller.signal.aborted) return;
        setError(error instanceof Error ? error.message : "Error loading notices.");
        setLoading(false);
      });
    return () => controller.abort();
  }, [branchId]);

  function openCreateModal() {
    setEditingNotice(null);
    setTitle("");
    setContent("");
    setStatus("PUBLISHED");
    setIsImportant(false);
    setShowAsPopup(false);
    setScope(isCentral ? "GLOBAL" : "BRANCH");
    setExpiresAt("");
    setIsModalOpen(true);
  }

  function openEditModal(notice: NoticeItem) {
    setEditingNotice(notice);
    setTitle(notice.title);
    setContent(notice.content);
    setStatus(notice.status);
    setIsImportant(notice.isImportant);
    setShowAsPopup(notice.showAsPopup);
    setScope(notice.scope);
    setExpiresAt(notice.expiresAt ? notice.expiresAt.slice(0, 10) : "");
    setIsModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    setBusy(true);
    setError("");
    setSuccess("");

    const payload: NoticeFormInput = {
      title: title.trim(),
      content: content.trim(),
      status,
      isImportant,
      showAsPopup,
      scope,
      branchId: scope === "BRANCH" ? branchId || null : null,
      branchName: scope === "BRANCH" ? "Current Branch" : "All Branches",
      expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
    };

    try {
      const url = editingNotice ? `/api/notices/${editingNotice.id}` : "/api/notices";
      const method = editingNotice ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to save notice.");
      }

      setSuccess(editingNotice ? "Notice updated successfully!" : "Notice created successfully!");
      setIsModalOpen(false);
      await loadNotices();
      setTimeout(() => setSuccess(""), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error saving notice.");
    } finally {
      setBusy(false);
    }
  }

  async function handleTogglePublish(notice: NoticeItem) {
    const nextStatus = notice.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
    try {
      const res = await fetch(`/api/notices/${notice.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        setSuccess(`Notice ${nextStatus === "PUBLISHED" ? "published to website" : "unpublished"}.`);
        await loadNotices();
        setTimeout(() => setSuccess(""), 3000);
      }
    } catch {
      setError("Failed to update notice status.");
    }
  }

  async function handleDelete(noticeId: string) {
    if (!window.confirm("Are you sure you want to delete this notice?")) return;
    try {
      const res = await fetch(`/api/notices/${noticeId}`, { method: "DELETE" });
      if (res.ok) {
        setSuccess("Notice deleted successfully.");
        await loadNotices();
        setTimeout(() => setSuccess(""), 3000);
      }
    } catch {
      setError("Failed to delete notice.");
    }
  }

  return (
    <div className="nbm-container">
      <div className="nbm-header">
        <div className="nbm-header-info">
          <h3>Notice Board &amp; Public Announcements</h3>
          <p>Create and publish clinic advisories that appear automatically on the Ale Dental website.</p>
        </div>

        {canManage && (
          <button type="button" className="nbm-btn-create" onClick={openCreateModal}>
            <Plus size={16} />
            <span>Create Notice</span>
          </button>
        )}
      </div>

      {success && (
        <div className="settings-alert-success">
          <CheckCircle2 size={16} />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className="settings-alert-error">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      <div className="nbm-table-wrapper">
        {loading ? (
          <div style={{ padding: "24px", color: "#64748b" }}>Loading notices...</div>
        ) : notices.length === 0 ? (
          <div style={{ padding: "24px", color: "#64748b" }}>
            No notices found. Click <strong>Create Notice</strong> to add one.
          </div>
        ) : (
          <table className="nbm-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Scope</th>
                <th>Status</th>
                <th>Published Date</th>
                <th>Expiry</th>
                {canManage && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {notices.map((n) => (
                <tr key={n.id}>
                  <td style={{ maxWidth: "280px" }}>
                    <div style={{ fontWeight: 600, color: "#162456" }}>
                      {n.title}
                      {n.isImportant && <span className="nbm-badge-important">Important</span>}
                      {n.showAsPopup && <span className="nbm-badge-popup">Popup</span>}
                    </div>
                    <div
                      style={{
                        fontSize: "0.78rem",
                        color: "#64748b",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        marginTop: "2px",
                      }}
                    >
                      {n.content}
                    </div>
                  </td>
                  <td>
                    {n.scope === "GLOBAL" ? (
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                        <Globe size={13} /> All Clinics
                      </span>
                    ) : (
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                        <Building size={13} /> {n.branchName || "Branch"}
                      </span>
                    )}
                  </td>
                  <td>
                    <span className={`nbm-status-pill ${n.status}`}>{n.status}</span>
                  </td>
                  <td>
                    {new Date(n.publishedAt).toLocaleDateString("en-NP", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </td>
                  <td>
                    {n.expiresAt
                      ? new Date(n.expiresAt).toLocaleDateString("en-NP", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })
                      : "No Expiry"}
                  </td>
                  {canManage && (
                    <td>
                      <div className="nbm-actions" hidden={!isCentral && (n.scope !== "BRANCH" || n.branchId !== branchId)}>
                        <button
                          type="button"
                          className={`nbm-action-btn ${n.status === "PUBLISHED" ? "unpublish" : "publish"}`}
                          onClick={() => handleTogglePublish(n)}
                          title={n.status === "PUBLISHED" ? "Unpublish from website" : "Publish to website"}
                        >
                          {n.status === "PUBLISHED" ? <EyeOff size={13} /> : <Eye size={13} />}
                          <span>{n.status === "PUBLISHED" ? "Unpublish" : "Publish"}</span>
                        </button>
                        <button
                          type="button"
                          className="nbm-action-btn"
                          onClick={() => openEditModal(n)}
                          title="Edit notice"
                        >
                          <Edit2 size={13} />
                        </button>
                        <button
                          type="button"
                          className="nbm-action-btn delete"
                          onClick={() => handleDelete(n.id)}
                          title="Delete notice"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* CREATE / EDIT MODAL */}
      {isModalOpen && (
        <div className="nbm-modal-overlay" role="dialog" aria-modal="true">
          <div className="nbm-modal">
            <div className="nbm-modal-header">
              <h4>{editingNotice ? "Edit Notice" : "Create New Notice"}</h4>
              <button
                type="button"
                className="spn-close-btn"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="nbm-modal-body">
                <div className="settings-field">
                  <label>Notice Title *</label>
                  <input
                    type="text"
                    className="settings-input"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Free Dental Health Camp in Butwal"
                    required
                  />
                </div>

                <div className="settings-field">
                  <label>Notice Content *</label>
                  <textarea
                    className="settings-input"
                    rows={4}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Enter the full announcement text for visitors..."
                    required
                  />
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                  <div className="settings-field">
                    <label>Scope</label>
                    <select
                      className="settings-select"
                      value={scope}
                      onChange={(e) => setScope(e.target.value as "GLOBAL" | "BRANCH")}
                    >
                      {isCentral && <option value="GLOBAL">Global (All Ale Dental Clinics)</option>}
                      <option value="BRANCH">Current Branch Only</option>
                    </select>
                  </div>

                  <div className="settings-field">
                    <label>Publication Status</label>
                    <select
                      className="settings-select"
                      value={status}
                      onChange={(e) => setStatus(e.target.value as "DRAFT" | "PUBLISHED" | "ARCHIVED")}
                    >
                      <option value="PUBLISHED">Published (Active on Website)</option>
                      <option value="DRAFT">Draft (Hidden)</option>
                      <option value="ARCHIVED">Archived</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                  <div className="settings-field">
                    <label>Optional Expiry Date</label>
                    <BsDate
                      type="date"
                      className="settings-input"
                      value={expiresAt}
                      onChange={(e) => setExpiresAt(e.target.value)}
                    />
                  </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "4px" }}>
                  <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "0.88rem" }}>
                    <input
                      type="checkbox"
                      checked={isImportant}
                      onChange={(e) => setIsImportant(e.target.checked)}
                    />
                    <span>Mark as <strong>Important / Priority</strong> (Highlighted badge)</span>
                  </label>

                  <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "0.88rem" }}>
                    <input
                      type="checkbox"
                      checked={showAsPopup}
                      onChange={(e) => setShowAsPopup(e.target.checked)}
                    />
                    <span>Show as <strong>Landing Page Popup</strong> on the public website</span>
                  </label>
                </div>
              </div>

              <div className="nbm-modal-footer">
                <button
                  type="button"
                  className="spn-btn-cancel"
                  onClick={() => setIsModalOpen(false)}
                  disabled={busy}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="spn-btn-send"
                  disabled={busy || !title.trim() || !content.trim()}
                >
                  {busy ? "Saving..." : editingNotice ? "Update Notice" : "Publish Notice"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
