"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Building2,
  Tag,
  Clock,
  Stethoscope,
  FlaskConical,
  Receipt,
  Languages,
  CheckCircle2,
  AlertCircle,
  Save,
  RotateCcw,
  Send,
  Bell,
} from "lucide-react";
import type { SystemSettings } from "@/data/contracts/settings";
import { DEFAULT_SYSTEM_SETTINGS } from "@/data/contracts/settings";
import { NoticeBoardManager } from "./notice-board-manager";
import { HierarchicalLabCatalogueManager } from "./hierarchical-lab-catalogue";
import { ProcedureSettings } from "./procedure-settings";
import "./live-settings.css";

type SettingsTab =
  | "clinic"
  | "patientId"
  | "barcode"
  | "scheduling"
  | "clinical"
  | "lab"
  | "billing"
  | "localization"
  | "notifications"
  | "notices";

export function LiveSettings({
  smsTokenPresent,
  initialSettings,
  isCentral,
  canManage,
  canInstallReportTemplate,
  canManageProcedures,
}: {
  smsTokenPresent?: boolean;
  initialSettings: SystemSettings;
  isCentral: boolean;
  canManage: boolean;
  canInstallReportTemplate?: boolean;
  canManageProcedures?: boolean;
}) {
  const [activeTab, setActiveTab] = useState<SettingsTab>("clinic");
  const [settings, setSettings] = useState<SystemSettings>(initialSettings);
  const [saving, setSaving] = useState(false);
  const [successNotice, setSuccessNotice] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [installingReportTemplate, setInstallingReportTemplate] = useState(false);

  const updateSection = <K extends keyof SystemSettings>(
    section: K,
    key: keyof SystemSettings[K],
    value: unknown
  ) => {
    setSettings((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [key]: value,
      },
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    setSuccessNotice("");
    setErrorMessage("");
    try {
      const response = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to save system settings.");
      }
      setSettings(data.settings);
      setSuccessNotice("System settings saved successfully. New rules are now active across the workspace.");
      setTimeout(() => setSuccessNotice(""), 6000);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Error saving settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    if (confirm("Reset all settings to default clinic values? Unsaved changes will be replaced.")) {
      setSettings(DEFAULT_SYSTEM_SETTINGS);
    }
  };

  return (
    <div className="settings-page-layout">
      {/* Header */}
      <div className="settings-header">
        <p className="settings-kicker">CENTRALIZED SYSTEM ADMINISTRATION</p>
        <h1>System Settings &amp; Clinical Configuration</h1>
        <p>
          Configure clinic identity, patient ID formats, barcode printing, scheduling, clinical handoffs, lab, billing, and language.
        </p>
      </div>

      {/* Notifications */}
      {successNotice && (
        <div className="settings-alert-success" role="status">
          <CheckCircle2 size={18} />
          <span>{successNotice}</span>
        </div>
      )}
      {errorMessage && (
        <div className="settings-alert-error" role="alert">
          <AlertCircle size={18} />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Settings Navigation Tabs */}
      <nav className="settings-tab-bar" role="tablist" aria-label="System Settings Categories">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "clinic"}
          className={`settings-tab-btn ${activeTab === "clinic" ? "active" : ""}`}
          onClick={() => setActiveTab("clinic")}
        >
          <Building2 size={16} />
          <span>Clinic &amp; Legal Info</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "patientId"}
          className={`settings-tab-btn ${activeTab === "patientId" ? "active" : ""}`}
          onClick={() => setActiveTab("patientId")}
        >
          <Tag size={16} />
          <span>Patient ID &amp; Registration</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "barcode"}
          className={`settings-tab-btn ${activeTab === "barcode" ? "active" : ""}`}
          onClick={() => setActiveTab("barcode")}
        >
          <Tag size={16} />
          <span>Barcode &amp; Stickers</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "scheduling"}
          className={`settings-tab-btn ${activeTab === "scheduling" ? "active" : ""}`}
          onClick={() => setActiveTab("scheduling")}
        >
          <Clock size={16} />
          <span>Appointments &amp; Visits</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "clinical"}
          className={`settings-tab-btn ${activeTab === "clinical" ? "active" : ""}`}
          onClick={() => setActiveTab("clinical")}
        >
          <Stethoscope size={16} />
          <span>Doctor &amp; Clinical Flow</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "lab"}
          className={`settings-tab-btn ${activeTab === "lab" ? "active" : ""}`}
          onClick={() => setActiveTab("lab")}
        >
          <FlaskConical size={16} />
          <span>Laboratory Settings</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "billing"}
          className={`settings-tab-btn ${activeTab === "billing" ? "active" : ""}`}
          onClick={() => setActiveTab("billing")}
        >
          <Receipt size={16} />
          <span>Billing &amp; Tax Rules</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "localization"}
          className={`settings-tab-btn ${activeTab === "localization" ? "active" : ""}`}
          onClick={() => setActiveTab("localization")}
        >
          <Languages size={16} />
          <span>Language &amp; System</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "notifications"}
          className={`settings-tab-btn ${activeTab === "notifications" ? "active" : ""}`}
          onClick={() => setActiveTab("notifications")}
        >
          <Send size={16} />
          <span>Communications &amp; Gateways</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "notices"}
          className={`settings-tab-btn ${activeTab === "notices" ? "active" : ""}`}
          onClick={() => setActiveTab("notices")}
        >
          <Bell size={16} />
          <span>Notice Board</span>
        </button>
      </nav>

      {/* TAB 1: CLINIC PROFILE */}
      {activeTab === "clinic" && (
        <div className="settings-card">
          <div className="settings-card-header">
            <h2>Clinic &amp; Organization Profile</h2>
            <p>Clinic branding, PAN registration, head office contact, and legal details</p>
          </div>
          {canManage && <fieldset className="settings-form-grid"><legend>Public landing page</legend>
{(["landingTitle","landingIntro","landingServices"] as const).map((key,i)=><label className="settings-field-group" key={key}>{["Headline","Introduction","Featured services · one per line"][i]}<textarea rows={i===0?2:5} maxLength={[110,500,1600][i]} placeholder="Leave blank for the original content" value={settings.clinic[key]} onChange={e=>updateSection("clinic",key,e.target.value)}/></label>)}
<p>Custom text appears in both languages. Save to publish.</p></fieldset>}
          <div className="settings-form-grid">
            <div className="settings-field-group">
              <label>Clinic Operating Name *</label>
              <input
                type="text"
                value={settings.clinic.name}
                onChange={(e) => updateSection("clinic", "name", e.target.value)}
                disabled={!canManage}
              />
            </div>
            <div className="settings-field-group">
              <label>Legal Entity Name</label>
              <input
                type="text"
                value={settings.clinic.legalName}
                onChange={(e) => updateSection("clinic", "legalName", e.target.value)}
                disabled={!canManage}
              />
            </div>
            <div className="settings-field-group">
              <label>PAN / Tax Registration No.</label>
              <input
                type="text"
                value={settings.clinic.panNumber}
                onChange={(e) => updateSection("clinic", "panNumber", e.target.value)}
                disabled={!canManage}
              />
            </div>
            <div className="settings-field-group">
              <label>Clinic Registration No.</label>
              <input
                type="text"
                value={settings.clinic.registrationNumber}
                onChange={(e) => updateSection("clinic", "registrationNumber", e.target.value)}
                disabled={!canManage}
              />
            </div>
            <div className="settings-field-group full-width">
              <label>Head Office Address</label>
              <input
                type="text"
                value={settings.clinic.headOfficeAddress}
                onChange={(e) => updateSection("clinic", "headOfficeAddress", e.target.value)}
                disabled={!canManage}
              />
            </div>
            <div className="settings-field-group">
              <label>Primary Phone</label>
              <input
                type="text"
                value={settings.clinic.primaryPhone}
                onChange={(e) => updateSection("clinic", "primaryPhone", e.target.value)}
                disabled={!canManage}
              />
            </div>
            <div className="settings-field-group">
              <label>Support Email</label>
              <input
                type="email"
                value={settings.clinic.supportEmail}
                onChange={(e) => updateSection("clinic", "supportEmail", e.target.value)}
                disabled={!canManage}
              />
            </div>
          </div>
          <div style={{ marginTop: "16px", padding: "12px", background: "#f8fafc", borderRadius: "8px" }}>
            <Link href="/app/live-branches" style={{ color: "#24358b", fontWeight: 700, fontSize: "13px" }}>
              🏢 Need to edit individual clinic branches (Kathmandu, Lalitpur, Bhaktapur, Pokhara, Chitwan)? Manage Branches ➔
            </Link>
          </div>
        </div>
      )}

      {/* TAB 2: PATIENT ID */}
      {activeTab === "patientId" && (
        <div className="settings-card">
          <div className="settings-card-header">
            <h2>Patient ID Generation &amp; Duplication Rules</h2>
            <p>Control unique organization-wide patient numbering and duplicate checks</p>
          </div>
          <div className="settings-form-grid">
            <div className="settings-field-group">
              <label>Patient ID Prefix</label>
              <input
                type="text"
                value={settings.patientId.prefix}
                onChange={(e) => updateSection("patientId", "prefix", e.target.value)}
                disabled={!canManage}
              />
              <span className="settings-field-hint">e.g. &quot;P-&quot; yields IDs like P-00001, P-00042</span>
            </div>
            <div className="settings-field-group">
              <label>Zero-Padding Length</label>
              <input
                type="number"
                min={3}
                max={8}
                value={settings.patientId.paddingLength}
                onChange={(e) => updateSection("patientId", "paddingLength", Number(e.target.value))}
                disabled={!canManage}
              />
              <span className="settings-field-hint">5 digits yields P-00001</span>
            </div>
            <div className="settings-field-group full-width">
              <label className="settings-checkbox-card">
                <input
                  type="checkbox"
                  checked={settings.patientId.duplicateDetectionPhone}
                  onChange={(e) => updateSection("patientId", "duplicateDetectionPhone", e.target.checked)}
                  disabled={!canManage}
                />
                <div>
                  <strong>Strict Mobile Phone Duplicate Detection</strong>
                  <small>Warns reception if a patient with the same 10-digit mobile number already exists</small>
                </div>
              </label>
            </div>
            <div className="settings-field-group full-width">
              <label className="settings-checkbox-card">
                <input
                  type="checkbox"
                  checked={settings.patientId.duplicateDetectionName}
                  onChange={(e) => updateSection("patientId", "duplicateDetectionName", e.target.checked)}
                  disabled={!canManage}
                />
                <div>
                  <strong>Similar Name Autocomplete &amp; Warning</strong>
                  <small>Surfaces existing records matching patient name during live reception typing</small>
                </div>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: BARCODE & STICKERS */}
      {activeTab === "barcode" && (
        <div className="settings-card">
          <div className="settings-card-header">
            <h2>Barcode &amp; Thermal Sticker Configuration</h2>
            <p>Barcode encoding and sticker dimensions for physical dental clinic cards</p>
          </div>
          <div className="settings-form-grid">
            <div className="settings-field-group">
              <label>Barcode Standard</label>
              <select
                value={settings.barcode.standard}
                onChange={(e) => updateSection("barcode", "standard", e.target.value)}
                disabled={!canManage}
              >
                <option value="CODE_128">Code 128 (Universal Scanner Standard)</option>
                <option value="QR_CODE">QR Code (2D Matrix)</option>
              </select>
            </div>
            <div className="settings-field-group">
              <label>Sticker Width (mm)</label>
              <input
                type="number"
                value={settings.barcode.stickerWidthMm}
                onChange={(e) => updateSection("barcode", "stickerWidthMm", Number(e.target.value))}
                disabled={!canManage}
              />
              <span className="settings-field-hint">Default 50 mm (~2 inches)</span>
            </div>
            <div className="settings-field-group">
              <label>Sticker Height (mm)</label>
              <input
                type="number"
                value={settings.barcode.stickerHeightMm}
                onChange={(e) => updateSection("barcode", "stickerHeightMm", Number(e.target.value))}
                disabled={!canManage}
              />
              <span className="settings-field-hint">Default 25 mm (~1 inch)</span>
            </div>
            <div className="settings-field-group full-width">
              <label className="settings-checkbox-card">
                <input
                  type="checkbox"
                  checked={settings.barcode.showClinicName}
                  onChange={(e) => updateSection("barcode", "showClinicName", e.target.checked)}
                  disabled={!canManage}
                />
                <div>
                  <strong>Show Clinic Name Header on Sticker</strong>
                  <small>Displays &quot;ALE DENTAL CLINIC&quot; and branch name</small>
                </div>
              </label>
            </div>
            <div className="settings-field-group full-width">
              <label className="settings-checkbox-card">
                <input
                  type="checkbox"
                  checked={settings.barcode.showDemographics}
                  onChange={(e) => updateSection("barcode", "showDemographics", e.target.checked)}
                  disabled={!canManage}
                />
                <div>
                  <strong>Show Patient Age, Gender &amp; Date</strong>
                  <small>Includes age/gender summary line below the barcode</small>
                </div>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SCHEDULING */}
      {activeTab === "scheduling" && (
        <div className="settings-card">
          <div className="settings-card-header">
            <h2>Appointments &amp; Visit Conversion Rules</h2>
            <p>Operational workflow for patient arrivals and chairside scheduling</p>
          </div>
          <div className="settings-form-grid">
            <div className="settings-field-group">
              <label>Default Consultation Slot (Minutes)</label>
              <input
                type="number"
                value={settings.scheduling.defaultSlotDurationMinutes}
                onChange={(e) => updateSection("scheduling", "defaultSlotDurationMinutes", Number(e.target.value))}
                disabled={!canManage}
              />
            </div>
            <div className="settings-field-group">
              <label>Clinic Operating Hours (Start to End)</label>
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <input
                  type="text"
                  value={settings.scheduling.workingHoursStart}
                  onChange={(e) => updateSection("scheduling", "workingHoursStart", e.target.value)}
                  disabled={!canManage}
                  style={{ width: "100px" }}
                />
                <span>to</span>
                <input
                  type="text"
                  value={settings.scheduling.workingHoursEnd}
                  onChange={(e) => updateSection("scheduling", "workingHoursEnd", e.target.value)}
                  disabled={!canManage}
                  style={{ width: "100px" }}
                />
              </div>
            </div>
            <div className="settings-field-group full-width">
              <label className="settings-checkbox-card">
                <input
                  type="checkbox"
                  checked={settings.scheduling.autoConvertArrivalToVisit}
                  onChange={(e) => updateSection("scheduling", "autoConvertArrivalToVisit", e.target.checked)}
                  disabled={!canManage}
                />
                <div>
                  <strong>Automatic Visit Creation on Arrival</strong>
                  <small>Confirming patient arrival immediately creates and queues the visit in the attending doctor&apos;s dashboard</small>
                </div>
              </label>
            </div>
            <div className="settings-field-group full-width">
              <label className="settings-checkbox-card">
                <input
                  type="checkbox"
                  checked={settings.scheduling.allowDirectWalkInVisits}
                  onChange={(e) => updateSection("scheduling", "allowDirectWalkInVisits", e.target.checked)}
                  disabled={!canManage}
                />
                <div>
                  <strong>Allow Reception Direct Walk-in Visits</strong>
                  <small>Reception can launch chairside visits directly for registered walk-in patients</small>
                </div>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: CLINICAL */}
      {activeTab === "clinical" && (
        <div className="settings-card">
          <div className="settings-card-header">
            <h2>Doctor &amp; Clinical Handoff Rules</h2>
            <p>Rules for chairside confirmation, physical prescription cards, and doctor transfers</p>
          </div>
          <div className="settings-form-grid">
            <div className="settings-field-group full-width">
              <label>Prescription Mode</label>
              <select
                value={settings.clinical.prescriptionMode}
                onChange={(e) => updateSection("clinical", "prescriptionMode", e.target.value)}
                disabled={!canManage}
              >
                <option value="PHYSICAL_CARD_PHOTO">Physical Card Photo Only (Doctor snaps written card photo)</option>
                <option value="HYBRID">Hybrid (Photo required + optional digital presets)</option>
                <option value="DIGITAL_TYPED">Digital Typed Prescriptions</option>
              </select>
              <span className="settings-field-hint">
                In client workflow, doctors physically write on the card and snap a photo. Reception transcribes medicines.
              </span>
            </div>
            <div className="settings-field-group full-width">
              <label className="settings-checkbox-card">
                <input
                  type="checkbox"
                  checked={settings.clinical.requireChairsideConfirmation}
                  onChange={(e) => updateSection("clinical", "requireChairsideConfirmation", e.target.checked)}
                  disabled={!canManage}
                />
                <div>
                  <strong>Require Doctor Chairside Confirmation</strong>
                  <small>Doctor clicks &quot;Confirm Chairside Visit&quot; when the patient is seated in the chair</small>
                </div>
              </label>
            </div>
            <div className="settings-field-group full-width">
              <label className="settings-checkbox-card">
                <input
                  type="checkbox"
                  checked={settings.clinical.allowDoctorTransfer}
                  onChange={(e) => updateSection("clinical", "allowDoctorTransfer", e.target.checked)}
                  disabled={!canManage}
                />
                <div>
                  <strong>Enable Doctor-to-Doctor Visit Transfer</strong>
                  <small>Allows attending dentist to transfer an active visit to another available dentist at the branch</small>
                </div>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: LAB */}
      {activeTab === "lab" && (
        <div className="settings-card">
          <div className="settings-card-header">
            <h2>Laboratory &amp; Diagnostic Settings</h2>
            <p>Workflow between Reception and Lab Technicians</p>
          </div>
          <div className="settings-form-grid">
            <div className="settings-field-group">
              <label htmlFor="lab-signature">Report signature image (PNG, up to 250 KB)</label>
              <input id="lab-signature" type="file" accept="image/png" disabled={!canManage} onChange={async event => {
                const file = event.target.files?.[0];
                if (!file) return;
                if (file.type !== "image/png" || file.size > 250000) { setErrorMessage("Choose a PNG up to 250 KB."); return; }
                const reader = new FileReader();
                reader.onload = () => { updateSection("laboratory", "signatureImage", String(reader.result)); setErrorMessage(""); };
                reader.onerror = () => setErrorMessage("Could not read this signature file.");
                reader.readAsDataURL(file);
              }} />
              {settings.laboratory.signatureImage && <><Image unoptimized width={180} height={72} src={settings.laboratory.signatureImage} alt="Saved report signature" style={{objectFit:"contain",maxWidth:180,maxHeight:72}} /><button type="button" disabled={!canManage} onClick={()=>updateSection("laboratory","signatureImage","")}>Remove signature</button></>}
            </div>
            <div className="settings-field-group">
              <label htmlFor="lab-report-format">Report format</label>
              <select id="lab-report-format" value={settings.laboratory.reportFormat} onChange={(e) => updateSection("laboratory", "reportFormat", e.target.value)} disabled={!canManage}>
                <option value="OFFICIAL">Official investigation report</option>
                <option value="COMPACT">Compact clinical report</option>
              </select>
              <small>The official format follows the supplied A4 report with departments, panels and subcategories.</small>
            </div>
            <div className="settings-field-group full-width">
              <label className="settings-checkbox-card">
                <input type="checkbox" checked={settings.laboratory.printHeaderByDefault} onChange={(e) => updateSection("laboratory", "printHeaderByDefault", e.target.checked)} disabled={!canManage} />
                <div><strong>Print clinic header by default</strong><small>Staff can change this for each print, including on preprinted letterhead.</small></div>
              </label>
            </div>
            <div className="settings-field-group">
              <label>Standard Turnaround Time (Hours)</label>
              <input
                type="number"
                value={settings.laboratory.defaultTurnaroundHours}
                onChange={(e) => updateSection("laboratory", "defaultTurnaroundHours", Number(e.target.value))}
                disabled={!canManage}
              />
            </div>
            <div className="settings-field-group full-width">
              <label className="settings-checkbox-card">
                <input
                  type="checkbox"
                  checked={settings.laboratory.autoNotifyReceptionOnResult}
                  onChange={(e) => updateSection("laboratory", "autoNotifyReceptionOnResult", e.target.checked)}
                  disabled={!canManage}
                />
                <div>
                  <strong>Instant Reception Notification on Completed Test</strong>
                  <small>When lab technician finalizes results, Reception is notified immediately to print reports</small>
                </div>
              </label>
            </div>
            <div className="settings-field-group full-width">
              <label className="settings-checkbox-card">
                <input
                  type="checkbox"
                  checked={settings.laboratory.specimenLabelTubePrint}
                  onChange={(e) => updateSection("laboratory", "specimenLabelTubePrint", e.target.checked)}
                  disabled={!canManage}
                />
                <div>
                  <strong>Specimen Tube Label Thermal Printing</strong>
                  <small>Enables printing specimen tube labels with patient name, voucher, and test name</small>
                </div>
              </label>
            </div>
          </div>

          <div style={{ marginTop: "28px", borderTop: "1px solid #e2e8f0", paddingTop: "20px" }}>
            {canInstallReportTemplate && <div className="settings-field-group" style={{ marginBottom: 18 }}>
              <h3>Official report test groups</h3>
              <p>Install the tests and CBC, RFT, LFT, lipid and blood sugar panels from the supplied report for every active branch. Existing test definitions and panel members are kept.</p>
              <button type="button" disabled={installingReportTemplate} onClick={async () => {
                setInstallingReportTemplate(true); setErrorMessage(""); setSuccessNotice("");
                try {
                  const response = await fetch("/api/lab/report-template", { method: "POST" });
                  const data = await response.json();
                  if (!response.ok) throw new Error(data.error || "Could not install report test groups.");
                  setSuccessNotice(`Report template installed across ${data.branches} branches: ${data.tests} tests and ${data.panels} panels. Refresh the lab order form to use them.`);
                } catch (error) { setErrorMessage(error instanceof Error ? error.message : "Could not install report test groups."); }
                finally { setInstallingReportTemplate(false); }
              }}>{installingReportTemplate ? "Installing…" : "Install official report test groups"}</button>
            </div>}
            <HierarchicalLabCatalogueManager canManage={canManage} />
          </div>
        </div>
      )}

      {/* TAB 7: BILLING */}
      {activeTab === "billing" && (
        <div className="settings-card">
          <div className="settings-card-header">
            <h2>Billing, Tax &amp; Receipt Rules</h2>
            <p>Invoice generation, health service tax exemption, and receipt notes</p>
          </div>
          <div className="settings-form-grid">
            <div className="settings-field-group">
              <label>Healthcare VAT / Tax Rate (%)</label>
              <input
                type="number"
                value={settings.billing.taxRatePercent}
                onChange={(e) => updateSection("billing", "taxRatePercent", Number(e.target.value))}
                disabled={!canManage}
              />
              <span className="settings-field-hint">0% for VAT-exempt dental healthcare</span>
            </div>
            <div className="settings-field-group full-width">
              <label>Invoice &amp; Receipt Footer Note</label>
              <textarea
                rows={2}
                value={settings.billing.invoiceFooterNote}
                onChange={(e) => updateSection("billing", "invoiceFooterNote", e.target.value)}
                disabled={!canManage}
              />
            </div>
          </div>
          <ProcedureSettings canManage={Boolean(canManageProcedures)} />
        </div>
      )}

      {/* TAB 8: LOCALIZATION */}
      {activeTab === "localization" && (
        <div className="settings-card">
          <div className="settings-card-header">
            <h2>Language, Calendar &amp; System Notifications</h2>
            <p>Bilingual English / Nepali toggle and polling configuration</p>
          </div>
          <div className="settings-form-grid">
            <div className="settings-field-group">
              <label>Default Interface Language</label>
              <select
                value={settings.localization.defaultLanguage}
                onChange={(e) => updateSection("localization", "defaultLanguage", e.target.value)}
                disabled={!canManage}
              >
                <option value="en">English</option>
                <option value="ne">नेपाली (Nepali)</option>
              </select>
            </div>
            <div className="settings-field-group">
              <label>Realtime Notification Polling Interval (Seconds)</label>
              <input
                type="number"
                min={5}
                max={60}
                value={settings.localization.realtimeNotificationPollingSeconds}
                onChange={(e) => updateSection("localization", "realtimeNotificationPollingSeconds", Number(e.target.value))}
                disabled={!canManage}
              />
            </div>
            <div className="settings-field-group full-width">
              <label className="settings-checkbox-card">
                <input
                  type="checkbox"
                  checked={settings.localization.bikramSambatCalendarEnabled}
                  onChange={(e) => updateSection("localization", "bikramSambatCalendarEnabled", e.target.checked)}
                  disabled={!canManage}
                />
                <div>
                  <strong>Bikram Sambat (वि.सं.) Dual Date Display</strong>
                  <small>Shows accurate Nepal Bikram Sambat date alongside AD date across all modules</small>
                </div>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* TAB 9: COMMUNICATIONS & NOTIFICATIONS */}
      {activeTab === "notifications" && (
        <div className="settings-card">
          <div className="settings-card-header">
            <h2>Patient Communication Gateways</h2>
            <p>Mobile number sign-in uses Sparrow SMS. Card ID sign-in works on a linked phone without SMS.</p>
            {canManage && <p role="status">
              {smsTokenPresent ? "Server token present. " : "Missing SPARROW_SMS_TOKEN on the app server. "}
              {settings.notifications.providerMode !== "LIVE" && "Select Live delivery. "}
              {!settings.notifications.sms.enabled && "Enable SMS notifications. "}
              {!settings.notifications.sms.senderId.trim() && "Enter your approved sender ID. "}
              Save changes and test with a registered phone. Carrier delivery and credits are checked separately.
            </p>}
          </div>
          <div className="settings-form-grid">
            <div className="settings-field-group full-width">
              <label>Delivery Mode</label>
              <select
                value={settings.notifications?.providerMode || "SIMULATED"}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    notifications: {
                      ...prev.notifications,
                      providerMode: e.target.value as "SIMULATED" | "LIVE",
                    },
                  }))
                }
                disabled={!canManage}
              >
                <option value="SIMULATED">Simulated Gateway (Local Demo &amp; Automated Verification)</option>
                <option value="LIVE">Live Production Gateways (Real SMS, WhatsApp &amp; Email)</option>
              </select>
            </div>

            {/* SMS GATEWAY */}
            <div className="settings-field-group">
              <label>SMS Gateway Provider</label>
              <input
                type="text"
                value={settings.notifications?.sms?.provider || "Sparrow SMS"}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    notifications: {
                      ...prev.notifications,
                      sms: {
                        ...prev.notifications?.sms,
                        provider: e.target.value,
                      },
                    },
                  }))
                }
                disabled={!canManage}
              />
            </div>

            <div className="settings-field-group">
              <label>SMS Sender ID (Masking)</label>
              <input
                type="text"
                value={settings.notifications?.sms?.senderId || "AleDental"}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    notifications: {
                      ...prev.notifications,
                      sms: {
                        ...prev.notifications?.sms,
                        senderId: e.target.value,
                      },
                    },
                  }))
                }
                disabled={!canManage}
              />
            </div>

            {/* EMAIL CONFIG */}
            <div className="settings-field-group">
              <label>From Email Address</label>
              <input
                type="email"
                value={settings.notifications?.email?.fromEmail || "care@aledental.com"}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    notifications: {
                      ...prev.notifications,
                      email: {
                        ...prev.notifications?.email,
                        fromEmail: e.target.value,
                      },
                    },
                  }))
                }
                disabled={!canManage}
              />
            </div>

            <div className="settings-field-group">
              <label>From Sender Name</label>
              <input
                type="text"
                value={settings.notifications?.email?.fromName || "Ale Dental Care"}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    notifications: {
                      ...prev.notifications,
                      email: {
                        ...prev.notifications?.email,
                        fromName: e.target.value,
                      },
                    },
                  }))
                }
                disabled={!canManage}
              />
            </div>

            {/* WHATSAPP CONFIG */}
            <div className="settings-field-group">
              <label>WhatsApp Business Provider</label>
              <input
                type="text"
                value={settings.notifications?.whatsapp?.provider || "WhatsApp Business Cloud"}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    notifications: {
                      ...prev.notifications,
                      whatsapp: {
                        ...prev.notifications?.whatsapp,
                        provider: e.target.value,
                      },
                    },
                  }))
                }
                disabled={!canManage}
              />
            </div>

            <div className="settings-field-group full-width">
              <label className="settings-checkbox-card">
                <input
                  type="checkbox"
                  checked={settings.notifications?.email?.enabled !== false}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      notifications: {
                        ...prev.notifications,
                        email: {
                          ...prev.notifications?.email,
                          enabled: e.target.checked,
                        },
                      },
                    }))
                  }
                  disabled={!canManage}
                />
                <div>
                  <strong>Enable Individual Email Notifications</strong>
                  <small>Allows clinical staff to send treatment and appointment emails to registered patients</small>
                </div>
              </label>
            </div>

            <div className="settings-field-group full-width">
              <label className="settings-checkbox-card">
                <input
                  type="checkbox"
                  checked={settings.notifications?.sms?.enabled !== false}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      notifications: {
                        ...prev.notifications,
                        sms: {
                          ...prev.notifications?.sms,
                          enabled: e.target.checked,
                        },
                      },
                    }))
                  }
                  disabled={!canManage}
                />
                <div>
                  <strong>Enable Individual SMS Notifications</strong>
                  <small>Allows front desk staff to dispatch direct SMS alerts to Nepal mobile numbers (98XXXXXXXX)</small>
                </div>
              </label>
            </div>

            <div className="settings-field-group full-width">
              <label className="settings-checkbox-card">
                <input
                  type="checkbox"
                  checked={settings.notifications?.whatsapp?.enabled !== false}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      notifications: {
                        ...prev.notifications,
                        whatsapp: {
                          ...prev.notifications?.whatsapp,
                          enabled: e.target.checked,
                        },
                      },
                    }))
                  }
                  disabled={!canManage}
                />
                <div>
                  <strong>Enable Individual WhatsApp Notifications</strong>
                  <small>Allows reception and lab to send WhatsApp notices and lab report links</small>
                </div>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* TAB 10: NOTICE BOARD */}
      {activeTab === "notices" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          <div className="settings-card">
            <div className="settings-card-header">
              <h2>Website Notice Board Configuration</h2>
              <p>Manage visibility and popup behavior for published patient notices on the public site</p>
            </div>
            <div className="settings-form-grid">
              <div className="settings-field-group full-width">
                <label className="settings-checkbox-card">
                  <input
                    type="checkbox"
                    checked={settings.notices?.publicNoticeBoardEnabled !== false}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        notices: {
                          ...prev.notices,
                          publicNoticeBoardEnabled: e.target.checked,
                        },
                      }))
                    }
                    disabled={!canManage}
                  />
                  <div>
                    <strong>Display Notice Board on Website Homepage</strong>
                    <small>When enabled, published notices appear in the dedicated section on the public landing page</small>
                  </div>
                </label>
              </div>

              <div className="settings-field-group full-width">
                <label className="settings-checkbox-card">
                  <input
                    type="checkbox"
                    checked={settings.notices?.popupEnabled !== false}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        notices: {
                          ...prev.notices,
                          popupEnabled: e.target.checked,
                        },
                      }))
                    }
                    disabled={!canManage}
                  />
                  <div>
                    <strong>Enable Important Notice Popups</strong>
                    <small>When enabled, notices marked with &quot;Show as Popup&quot; will gently display once per visitor session</small>
                  </div>
                </label>
              </div>
            </div>
          </div>

          <NoticeBoardManager isCentral={isCentral} canManage={canManage} />
        </div>
      )}

      {/* Save Action Bar */}
      {canManage && (
        <div className="settings-save-bar">
          <button
            type="button"
            className="button button-outline"
            onClick={handleResetDefaults}
            disabled={saving}
          >
            <RotateCcw size={15} />
            <span>Reset to Defaults</span>
          </button>
          <button
            type="button"
            className="settings-btn-save"
            onClick={handleSave}
            disabled={saving}
          >
            <Save size={16} />
            <span>{saving ? "Saving…" : "Save All System Settings"}</span>
          </button>
        </div>
      )}
    </div>
  );
}
