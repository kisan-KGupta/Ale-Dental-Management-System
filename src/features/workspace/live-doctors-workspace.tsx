"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Stethoscope, Users } from "lucide-react";
import { DoctorDashboardView, type DoctorDashboardData } from "./doctor-dashboard-view";
import { DoctorDirectoryView } from "./doctor-directory";
import "./live-doctors-workspace.css";

type DirectoryDoctor = {
  id: string;
  fullName: string;
  specialty: string | null;
  qualifications: string | null;
  postGraduation: string | null;
  licenseNumber: string | null;
  contact: string | null;
  active: boolean;
  consultationAvailable: boolean;
  appointmentEligible: boolean;
  staffProfileId: string | null;
  linkedStaffName: string | null;
  branchIds: string[];
  branchNames: string[];
  updatedAt: string;
  experience: string;
  verificationStatus: "PENDING" | "VERIFIED" | "UNVERIFIED";
  description: string;
  services: string;
  languages: string;
  availableDays: string;
  consultationHours: string;
  photo: string;
  showOnWebsite: boolean;
  featureOnHomepage: boolean;
};

type Branch = { id: string; name: string };
type Staff = { id: string; name: string; branchId: string };

export function LiveDoctorsWorkspace({
  doctorDashboard,
  directoryDoctors,
  branches,
  staff,
  canManage,
  canWriteVisits,
  canPrescribe,
  currentBranchId,
  currentDate,
  initialTab = "dashboard",
}: {
  doctorDashboard: DoctorDashboardData | null;
  directoryDoctors: DirectoryDoctor[];
  branches: Branch[];
  staff: Staff[];
  canManage: boolean;
  canWriteVisits: boolean;
  canPrescribe: boolean;
  currentBranchId: string | null;
  currentDate: string;
  initialTab?: "dashboard" | "directory";
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"dashboard" | "directory">(initialTab);

  function handleDoctorChange(doctorId: string) {
    const params = new URLSearchParams();
    if (currentBranchId) params.set("branchId", currentBranchId);
    params.set("doctorId", doctorId);
    params.set("tab", "dashboard");
    router.push(`/app/live-doctors?${params.toString()}`);
  }

  return (
    <div className="live-doctors-workspace">
      {/* TOP TAB SWITCHER */}
      <div className="live-doctors-nav-bar" role="tablist" aria-label="Doctor workspace navigation">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "dashboard"}
          className={`doctors-nav-tab ${activeTab === "dashboard" ? "is-active" : ""}`}
          onClick={() => setActiveTab("dashboard")}
        >
          <Stethoscope size={16} />
          <span>Doctor Clinical Dashboard & Queue</span>
          {doctorDashboard && doctorDashboard.stats.waitingCount > 0 && (
            <span className="doctors-tab-badge green">
              {doctorDashboard.stats.waitingCount} waiting
            </span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "directory"}
          className={`doctors-nav-tab ${activeTab === "directory" ? "is-active" : ""}`}
          onClick={() => setActiveTab("directory")}
        >
          <Users size={16} />
          <span>Doctor Directory & Qualifications ({directoryDoctors.length})</span>
        </button>
      </div>

      {/* TAB CONTENT: DOCTOR CLINICAL DASHBOARD */}
      {activeTab === "dashboard" && (
        <div className="doctors-tab-content" role="tabpanel" aria-label="Doctor Clinical Dashboard">
          {doctorDashboard ? (
            <DoctorDashboardView
              data={doctorDashboard}
              currentBranchId={currentBranchId}
              currentDate={currentDate}
              canWriteVisits={canWriteVisits}
              canPrescribe={canPrescribe}
              onDoctorChange={handleDoctorChange}
            />
          ) : (
            <div className="live-patients-card" style={{ padding: "30px", textAlign: "center" }}>
              <Stethoscope size={36} style={{ color: "#94a3b8", margin: "0 auto 12px" }} />
              <h3 style={{ fontSize: "16px", color: "#172451", margin: "0 0 6px" }}>No Doctor Account Linked</h3>
              <p style={{ fontSize: "13px", color: "#64748b", margin: 0 }}>
                Link a dentist login account in the Doctor Directory tab to access chairside queues and clinical consults.
              </p>
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT: DOCTOR DIRECTORY */}
      {activeTab === "directory" && (
        <div className="doctors-tab-content" role="tabpanel" aria-label="Doctor Directory">
          <p className="mb-4 text-sm text-slate-600">
            Official dental practitioner directory across all 5 clinic branches. Confirmed branch affiliations, qualifications, and active login accounts are maintained below.
          </p>
          <DoctorDirectoryView
            doctors={directoryDoctors}
            branches={branches}
            staff={staff}
            canManage={canManage}
          />
        </div>
      )}
    </div>
  );
}
