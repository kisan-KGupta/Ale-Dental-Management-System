"use client";

import { useState, useEffect } from "react";
import {
  X,
  Send,
  Mail,
  MessageCircle,
  Phone,
  AlertCircle,
  CheckCircle2,
  Clock,
  History,
} from "lucide-react";
import type {
  NotificationChannel,
  NotificationTemplateType,
  PatientNotificationRecord,
} from "@/data/contracts/notifications";
import "./send-patient-notification-modal.css";

export interface SendPatientNotificationModalProps {
  patient: {
    id: string;
    patientNumber?: string | null;
    name: string;
    phone?: string | null;
    email?: string | null;
  };
  branchId?: string;
  defaultChannel?: NotificationChannel;
  defaultTemplate?: NotificationTemplateType;
  relatedType?: "appointment" | "visit" | "labOrder" | "invoice" | "prescription" | "general";
  relatedId?: string | null;
  onClose: () => void;
  onSuccess?: () => void;
}

export function SendPatientNotificationModal({
  patient,
  branchId = "B1",
  defaultChannel = "SMS",
  defaultTemplate = "GENERAL",
  relatedType = "general",
  relatedId = null,
  onClose,
  onSuccess,
}: SendPatientNotificationModalProps) {
  const [channel, setChannel] = useState<NotificationChannel>(defaultChannel);
  const [templateType, setTemplateType] = useState<NotificationTemplateType>(defaultTemplate);
  const [recipient, setRecipient] = useState<string>("");
  const [subject, setSubject] = useState<string>("");
  const [message, setMessage] = useState<string>("");
  const [simulateFailure, setSimulateFailure] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [history, setHistory] = useState<PatientNotificationRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(true);

  // Set recipient based on selected channel
  useEffect(() => {
    if (channel === "EMAIL") {
      setRecipient(patient.email || "");
      if (!subject) setSubject(`Update from Ale Dental: ${templateType.replace("_", " ")}`);
    } else {
      setRecipient(patient.phone || "");
    }
  }, [channel, patient.email, patient.phone, templateType, subject]);

  // Set message templates
  const applyTemplate = (type: NotificationTemplateType) => {
    setTemplateType(type);
    const pName = patient.name || "Valued Patient";
    switch (type) {
      case "APPOINTMENT_REMINDER":
        setSubject("Dental Appointment Reminder — Ale Dental");
        setMessage(
          `Namaste ${pName}, this is a reminder for your upcoming appointment at Ale Dental. Please arrive 10 minutes early. For inquiries, call 071-540123.`
        );
        break;
      case "LAB_READY":
        setSubject("Laboratory Test Results Ready — Ale Dental");
        setMessage(
          `Namaste ${pName}, your dental laboratory test reports are ready for review at Ale Dental. You may collect your printed report at the reception or discuss with your doctor.`
        );
        break;
      case "PRESCRIPTION_READY":
        setSubject("Prescription & Treatment Update — Ale Dental");
        setMessage(
          `Namaste ${pName}, your prescription from your recent dental consultation has been updated. Please adhere to the instructions provided by your dental doctor.`
        );
        break;
      case "BILL_RECEIPT":
        setSubject("Invoice / Receipt Notice — Ale Dental");
        setMessage(
          `Namaste ${pName}, your payment invoice for your dental visit at Ale Dental has been settled. Thank you for choosing Ale Dental for your oral healthcare.`
        );
        break;
      case "FOLLOW_UP":
        setSubject("Follow-up Dental Care — Ale Dental");
        setMessage(
          `Namaste ${pName}, we hope you are recovering well from your recent dental procedure. Please feel free to reach out to Ale Dental if you have any questions or require a check-up.`
        );
        break;
      case "GENERAL":
      default:
        setSubject("Notification from Ale Dental");
        setMessage(
          `Namaste ${pName}, message from Ale Dental: `
        );
        break;
    }
  };

  // Load template on mount
  useEffect(() => {
    applyTemplate(defaultTemplate);
  }, [defaultTemplate]);

  // Fetch patient notification history
  useEffect(() => {
    async function loadLogs() {
      try {
        setLoadingHistory(true);
        const res = await fetch(`/api/patient-notifications?patientId=${encodeURIComponent(patient.id)}`);
        if (res.ok) {
          const data = await res.json();
          setHistory(data.notifications || []);
        }
      } catch (err) {
        console.error("Failed to load patient notifications:", err);
      } finally {
        setLoadingHistory(false);
      }
    }
    loadLogs();
  }, [patient.id]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!recipient.trim()) {
      setFeedback({ type: "error", text: "Please enter a valid recipient contact address or phone." });
      return;
    }
    if (!message.trim()) {
      setFeedback({ type: "error", text: "Please enter the notification message." });
      return;
    }

    setBusy(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/patient-notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: patient.id,
          patientName: patient.name,
          channel,
          recipient: recipient.trim(),
          templateType,
          subject: subject.trim(),
          message: message.trim(),
          relatedType,
          relatedId,
          branchId,
          simulateFailure,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to send notification.");
      }

      const sentRecord: PatientNotificationRecord = data.notification;
      setHistory((prev) => [sentRecord, ...prev]);

      if (sentRecord.status === "SENT") {
        setFeedback({
          type: "success",
          text: `Notification successfully sent via ${channel} to ${recipient}!`,
        });
        if (onSuccess) onSuccess();
      } else {
        setFeedback({
          type: "error",
          text: `Notification status marked as FAILED: ${sentRecord.failedReason || "Gateway rejected message."}`,
        });
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Network error sending notification.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="spn-overlay" role="dialog" aria-modal="true">
      <div className="spn-modal">
        <header className="spn-header">
          <h3>
            <Send size={18} /> Send Individual Patient Notification
          </h3>
          <button type="button" className="spn-close-btn" onClick={onClose} aria-label="Close dialog">
            <X size={20} />
          </button>
        </header>

        <form onSubmit={handleSend} className="spn-body">
          {/* Patient summary banner */}
          <div className="spn-patient-banner">
            <div className="spn-patient-info">
              <strong>{patient.name}</strong>
              {patient.patientNumber && (
                <span className="spn-patient-id">{patient.patientNumber}</span>
              )}
            </div>
            <div className="spn-patient-contacts">
              <span>📞 {patient.phone || "No phone"}</span>
              <span>✉️ {patient.email || "No email"}</span>
            </div>
          </div>

          {feedback && (
            <div
              className={`spn-alert ${
                feedback.type === "success" ? "spn-alert-success" : "spn-alert-error"
              }`}
            >
              {feedback.type === "success" ? (
                <CheckCircle2 size={16} style={{ display: "inline", marginRight: "6px" }} />
              ) : (
                <AlertCircle size={16} style={{ display: "inline", marginRight: "6px" }} />
              )}
              {feedback.text}
            </div>
          )}

          {/* Channel selector */}
          <div className="spn-form-group">
            <label>Select Communication Channel *</label>
            <div className="spn-channel-selector">
              <button
                type="button"
                className={`spn-channel-btn spn-sms ${channel === "SMS" ? "active" : ""}`}
                onClick={() => setChannel("SMS")}
              >
                <Phone size={20} />
                <span>SMS</span>
              </button>
              <button
                type="button"
                className={`spn-channel-btn spn-whatsapp ${channel === "WHATSAPP" ? "active" : ""}`}
                onClick={() => setChannel("WHATSAPP")}
              >
                <MessageCircle size={20} />
                <span>WhatsApp</span>
              </button>
              <button
                type="button"
                className={`spn-channel-btn spn-email ${channel === "EMAIL" ? "active" : ""}`}
                onClick={() => setChannel("EMAIL")}
              >
                <Mail size={20} />
                <span>Email</span>
              </button>
            </div>
          </div>

          {/* Quick template chips */}
          <div className="spn-form-group">
            <label>Message Template Presets</label>
            <div className="spn-template-chips">
              <button
                type="button"
                className="spn-chip"
                onClick={() => applyTemplate("APPOINTMENT_REMINDER")}
              >
                📅 Appointment Reminder
              </button>
              <button
                type="button"
                className="spn-chip"
                onClick={() => applyTemplate("LAB_READY")}
              >
                🧪 Lab Report Ready
              </button>
              <button
                type="button"
                className="spn-chip"
                onClick={() => applyTemplate("PRESCRIPTION_READY")}
              >
                💊 Prescription Notice
              </button>
              <button
                type="button"
                className="spn-chip"
                onClick={() => applyTemplate("BILL_RECEIPT")}
              >
                🧾 Invoice / Settlement
              </button>
              <button
                type="button"
                className="spn-chip"
                onClick={() => applyTemplate("FOLLOW_UP")}
              >
                🩺 Follow-up Care
              </button>
              <button
                type="button"
                className="spn-chip"
                onClick={() => applyTemplate("GENERAL")}
              >
                💬 Custom Message
              </button>
            </div>
          </div>

          {/* Recipient field */}
          <div className="spn-form-group">
            <label>
              {channel === "EMAIL" ? "Recipient Email Address *" : "Recipient Mobile / WhatsApp Number *"}
            </label>
            <input
              type={channel === "EMAIL" ? "email" : "tel"}
              className="spn-input"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder={channel === "EMAIL" ? "patient@example.com" : "98XXXXXXXX"}
              required
            />
          </div>

          {/* Subject field (for Email) */}
          {channel === "EMAIL" && (
            <div className="spn-form-group">
              <label>Subject *</label>
              <input
                type="text"
                className="spn-input"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Email Subject Line"
                required
              />
            </div>
          )}

          {/* Message textarea */}
          <div className="spn-form-group">
            <label>Message Content * ({message.length}/2000 chars)</label>
            <textarea
              className="spn-textarea"
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Type your communication message here..."
              required
            />
          </div>

          {/* Recipient preview */}
          <div className="spn-preview-box">
            <strong>Preview:</strong> Dispatching via <u>{channel}</u> to <u>{recipient || "(no recipient)"}</u>
          </div>

          {/* History table */}
          <div className="spn-history-section">
            <div className="spn-history-title">
              <History size={14} style={{ display: "inline", marginRight: "4px" }} />
              Past Communications ({history.length})
            </div>
            {loadingHistory ? (
              <p style={{ fontSize: "0.8rem", color: "#64748b" }}>Loading communication logs...</p>
            ) : history.length === 0 ? (
              <p style={{ fontSize: "0.8rem", color: "#64748b" }}>No previous notifications recorded for this patient.</p>
            ) : (
              <table className="spn-history-table">
                <thead>
                  <tr>
                    <th>Channel</th>
                    <th>Recipient</th>
                    <th>Message</th>
                    <th>Status</th>
                    <th>Sent At</th>
                  </tr>
                </thead>
                <tbody>
                  {history.slice(0, 5).map((log) => (
                    <tr key={log.id}>
                      <td>
                        <strong>{log.channel}</strong>
                      </td>
                      <td>{log.recipient}</td>
                      <td style={{ maxWidth: "200px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {log.message}
                      </td>
                      <td>
                        <span className={`spn-status-pill ${log.status}`}>{log.status}</span>
                      </td>
                      <td>
                        {new Date(log.sentAt).toLocaleDateString("en-NP", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Footer actions */}
          <div className="spn-footer">
            <label className="spn-simulate-failure" title="Test error handling and delivery failure logs">
              <input
                type="checkbox"
                checked={simulateFailure}
                onChange={(e) => setSimulateFailure(e.target.checked)}
              />
              <span>Simulate Gateway Failure (Test)</span>
            </label>

            <div className="spn-actions">
              <button type="button" className="spn-btn-cancel" onClick={onClose} disabled={busy}>
                Cancel
              </button>
              <button type="submit" className="spn-btn-send" disabled={busy || !recipient.trim() || !message.trim()}>
                <Send size={16} />
                {busy ? "Sending..." : `Send ${channel}`}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
