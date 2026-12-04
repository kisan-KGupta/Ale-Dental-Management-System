"use client";

import { useState, useMemo } from "react";
import {
  Layers,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  Search,
  ChevronDown,
  ChevronRight,
  FolderTree,
  FlaskConical,
  Save,
  X,
  FileSpreadsheet,
} from "lucide-react";
import { OFFICIAL_MEDIMASTER_PRICE_LIST } from "./medimaster-test-catalog";
import "./live-lab-workspace.css";

export type TestParameter = {
  id: string;
  name: string;
  displayName?: string;
  department: string;
  panelName?: string;
  subheading?: string;
  resultType: "NUMERIC" | "TEXT" | "QUALITATIVE" | "RANGE";
  unit: string;
  referenceRange: string;
  method: string;
  displayOrder: number;
  active: boolean;
  priceNpr?: number;
};

// Standard predefined hierarchical templates matching Nepal clinical standards & MediMaster
const DEFAULT_HIERARCHICAL_CATALOGUE: TestParameter[] = [
  // Haematology -> Complete Blood Count (CBC) -> General Blood Picture
  { id: "p1", name: "Haemoglobin (Hb)", displayName: "Haemoglobin (Hb)", department: "Haematology", panelName: "Complete Blood Count (CBC)", subheading: "General Blood Picture", resultType: "NUMERIC", unit: "g/dL", referenceRange: "12.0 - 17.5", method: "Photometric / Cyanmethemoglobin", displayOrder: 1, active: true, priceNpr: 150 },
  { id: "p2", name: "Total Leucocyte Count (TLC)", displayName: "Total Leucocyte Count (WBC)", department: "Haematology", panelName: "Complete Blood Count (CBC)", subheading: "General Blood Picture", resultType: "NUMERIC", unit: "/cumm", referenceRange: "4,000 - 11,000", method: "Automated Electrical Impedance", displayOrder: 2, active: true, priceNpr: 100 },
  { id: "p3", name: "Platelet Count", displayName: "Platelet Count", department: "Haematology", panelName: "Complete Blood Count (CBC)", subheading: "General Blood Picture", resultType: "NUMERIC", unit: "/cumm", referenceRange: "150,000 - 450,000", method: "Automated Electrical Impedance", displayOrder: 3, active: true, priceNpr: 450 },
  { id: "p4", name: "Packed Cell Volume (PCV)", displayName: "Packed Cell Volume (Hematocrit)", department: "Haematology", panelName: "Complete Blood Count (CBC)", subheading: "General Blood Picture", resultType: "NUMERIC", unit: "%", referenceRange: "36.0 - 48.0", method: "Calculated / Microhematocrit", displayOrder: 4, active: true, priceNpr: 100 },

  // Haematology -> Complete Blood Count (CBC) -> Differential Leucocyte Count (DLC)
  { id: "p5", name: "Neutrophils", displayName: "Neutrophils", department: "Haematology", panelName: "Complete Blood Count (CBC)", subheading: "Differential Leucocyte Count (DLC)", resultType: "NUMERIC", unit: "%", referenceRange: "40 - 75", method: "Automated Flow Cytometry / Manual", displayOrder: 5, active: true },
  { id: "p6", name: "Lymphocytes", displayName: "Lymphocytes", department: "Haematology", panelName: "Complete Blood Count (CBC)", subheading: "Differential Leucocyte Count (DLC)", resultType: "NUMERIC", unit: "%", referenceRange: "20 - 45", method: "Automated Flow Cytometry / Manual", displayOrder: 6, active: true },
  { id: "p7", name: "Monocytes", displayName: "Monocytes", department: "Haematology", panelName: "Complete Blood Count (CBC)", subheading: "Differential Leucocyte Count (DLC)", resultType: "NUMERIC", unit: "%", referenceRange: "2 - 10", method: "Automated Flow Cytometry / Manual", displayOrder: 7, active: true },
  { id: "p8", name: "Eosinophils", displayName: "Eosinophils", department: "Haematology", panelName: "Complete Blood Count (CBC)", subheading: "Differential Leucocyte Count (DLC)", resultType: "NUMERIC", unit: "%", referenceRange: "1 - 6", method: "Automated Flow Cytometry / Manual", displayOrder: 8, active: true },
  { id: "p9", name: "Basophils", displayName: "Basophils", department: "Haematology", panelName: "Complete Blood Count (CBC)", subheading: "Differential Leucocyte Count (DLC)", resultType: "NUMERIC", unit: "%", referenceRange: "0 - 1", method: "Automated Flow Cytometry / Manual", displayOrder: 9, active: true },

  // Haematology -> Complete Blood Count (CBC) -> RBC Indices
  { id: "p10", name: "MCV", displayName: "Mean Corpuscular Volume (MCV)", department: "Haematology", panelName: "Complete Blood Count (CBC)", subheading: "RBC Indices", resultType: "NUMERIC", unit: "fL", referenceRange: "80 - 100", method: "Calculated", displayOrder: 10, active: true },
  { id: "p11", name: "MCH", displayName: "Mean Corpuscular Haemoglobin", department: "Haematology", panelName: "Complete Blood Count (CBC)", subheading: "RBC Indices", resultType: "NUMERIC", unit: "pg", referenceRange: "27 - 32", method: "Calculated", displayOrder: 11, active: true },
  { id: "p12", name: "MCHC", displayName: "MCHC", department: "Haematology", panelName: "Complete Blood Count (CBC)", subheading: "RBC Indices", resultType: "NUMERIC", unit: "g/dL", referenceRange: "32 - 36", method: "Calculated", displayOrder: 12, active: true },
  { id: "p32", name: "Total RBC Count", displayName: "Total RBC Count", department: "Haematology", panelName: "Complete Blood Count (CBC)", subheading: "General Blood Picture", resultType: "NUMERIC", unit: "million/cumm", referenceRange: "", method: "", displayOrder: 13, active: true },

  // Biochemistry -> Renal Function Test (RFT)
  { id: "p13", name: "Blood Urea", displayName: "Urea", department: "Biochemistry", panelName: "Renal Function Test (RFT)", subheading: "Kidney Profile", resultType: "NUMERIC", unit: "mg/dL", referenceRange: "15 - 45", method: "Urease / GLDH Kinetic", displayOrder: 1, active: true, priceNpr: 300 },
  { id: "p14", name: "Serum Creatinine", displayName: "Creatinine", department: "Biochemistry", panelName: "Renal Function Test (RFT)", subheading: "Kidney Profile", resultType: "NUMERIC", unit: "mg/dL", referenceRange: "0.6 - 1.2", method: "Modified Jaffe Kinetic", displayOrder: 2, active: true, priceNpr: 350 },
  { id: "p15", name: "Serum Uric Acid", displayName: "Uric Acid", department: "Biochemistry", panelName: "Renal Function Test (RFT)", subheading: "Kidney Profile", resultType: "NUMERIC", unit: "mg/dL", referenceRange: "3.5 - 7.2", method: "Uricase / POD Enzymatic", displayOrder: 3, active: true, priceNpr: 300 },
  { id: "p16", name: "Sodium (Na+)", displayName: "Sodium", department: "Biochemistry", panelName: "Renal Function Test (RFT)", subheading: "Electrolytes", resultType: "NUMERIC", unit: "mEq/L", referenceRange: "135 - 145", method: "Ion Selective Electrode (ISE)", displayOrder: 4, active: true, priceNpr: 400 },
  { id: "p17", name: "Potassium (K+)", displayName: "Potassium", department: "Biochemistry", panelName: "Renal Function Test (RFT)", subheading: "Electrolytes", resultType: "NUMERIC", unit: "mEq/L", referenceRange: "3.5 - 5.0", method: "Ion Selective Electrode (ISE)", displayOrder: 5, active: true, priceNpr: 250 },

  // Biochemistry -> Liver Function Test (LFT)
  { id: "p18", name: "Total Bilirubin", displayName: "Total Bilirubin", department: "Biochemistry", panelName: "Liver Function Test (LFT)", subheading: "Bilirubin Fractions", resultType: "NUMERIC", unit: "mg/dL", referenceRange: "0.2 - 1.2", method: "Diazo / DCA", displayOrder: 1, active: true, priceNpr: 200 },
  { id: "p19", name: "Direct Bilirubin", displayName: "Direct Bilirubin (Conjugated)", department: "Biochemistry", panelName: "Liver Function Test (LFT)", subheading: "Bilirubin Fractions", resultType: "NUMERIC", unit: "mg/dL", referenceRange: "0.0 - 0.3", method: "Diazo / DCA", displayOrder: 2, active: true, priceNpr: 200 },
  { id: "p20", name: "SGOT (AST)", displayName: "SGOT (AST)", department: "Biochemistry", panelName: "Liver Function Test (LFT)", subheading: "Liver Enzymes", resultType: "NUMERIC", unit: "U/L", referenceRange: "10 - 40", method: "IFCC without Pyridoxal Phosphate", displayOrder: 3, active: true, priceNpr: 350 },
  { id: "p21", name: "SGPT (ALT)", displayName: "SGPT (ALT)", department: "Biochemistry", panelName: "Liver Function Test (LFT)", subheading: "Liver Enzymes", resultType: "NUMERIC", unit: "U/L", referenceRange: "10 - 45", method: "IFCC without Pyridoxal Phosphate", displayOrder: 4, active: true, priceNpr: 350 },
  { id: "p22", name: "Alkaline Phosphatase", displayName: "Alkaline Phosphatase (ALP)", department: "Biochemistry", panelName: "Liver Function Test (LFT)", subheading: "Liver Enzymes", resultType: "NUMERIC", unit: "U/L", referenceRange: "40 - 130", method: "p-NPP / DEA Kinetic", displayOrder: 5, active: true, priceNpr: 350 },
  { id: "p23", name: "Total Protein", displayName: "Total Protein", department: "Biochemistry", panelName: "Liver Function Test (LFT)", subheading: "Proteins", resultType: "NUMERIC", unit: "g/dL", referenceRange: "6.0 - 8.3", method: "Biuret Endpoint", displayOrder: 6, active: true, priceNpr: 300 },
  { id: "p24", name: "Serum Albumin", displayName: "Albumin", department: "Biochemistry", panelName: "Liver Function Test (LFT)", subheading: "Proteins", resultType: "NUMERIC", unit: "g/dL", referenceRange: "3.5 - 5.0", method: "Bromocresol Green (BCG)", displayOrder: 7, active: true, priceNpr: 300 },

  // Biochemistry -> Lipid Profile
  { id: "p25", name: "Total Cholesterol", displayName: "Total Cholesterol", department: "Biochemistry", panelName: "Lipid Profile", subheading: "Lipid Fractions", resultType: "NUMERIC", unit: "mg/dL", referenceRange: "< 200", method: "CHOD-PAP Enzymatic", displayOrder: 1, active: true, priceNpr: 300 },
  { id: "p26", name: "Triglycerides", displayName: "Triglycerides", department: "Biochemistry", panelName: "Lipid Profile", subheading: "Lipid Fractions", resultType: "NUMERIC", unit: "mg/dL", referenceRange: "< 150", method: "GPO-PAP Enzymatic", displayOrder: 2, active: true, priceNpr: 300 },
  { id: "p27", name: "HDL Cholesterol", displayName: "HDL Cholesterol", department: "Biochemistry", panelName: "Lipid Profile", subheading: "Lipid Fractions", resultType: "NUMERIC", unit: "mg/dL", referenceRange: "> 40", method: "Direct Enzymatic Immunoinhibition", displayOrder: 3, active: true, priceNpr: 300 },
  { id: "p28", name: "LDL Cholesterol", displayName: "LDL Cholesterol", department: "Biochemistry", panelName: "Lipid Profile", subheading: "Lipid Fractions", resultType: "NUMERIC", unit: "mg/dL", referenceRange: "< 100", method: "Direct / Friedewald Equation", displayOrder: 4, active: true, priceNpr: 300 },
  { id: "p33", name: "VLDL", displayName: "VLDL", department: "Biochemistry", panelName: "Lipid Profile", subheading: "Lipid Fractions", resultType: "NUMERIC", unit: "mg/dL", referenceRange: "5 - 40", method: "", displayOrder: 5, active: true },
  { id: "p34", name: "Fasting Blood Sugar (FBS)", displayName: "Fasting Blood Sugar (FBS)", department: "Biochemistry", panelName: "Blood Sugar", subheading: "", resultType: "NUMERIC", unit: "mg/dL", referenceRange: "60 - 110", method: "GOD-POD", displayOrder: 1, active: true },

  // Endocrinology -> Thyroid Function Test (TFT)
  { id: "p29", name: "Free T3 (FT3)", displayName: "Free Triiodothyronine (FT3)", department: "Endocrinology", panelName: "Thyroid Function Test (TFT)", subheading: "Thyroid Hormones", resultType: "NUMERIC", unit: "pg/mL", referenceRange: "2.0 - 4.4", method: "Chemiluminescent Immunoassay (CLIA)", displayOrder: 1, active: true, priceNpr: 600 },
  { id: "p30", name: "Free T4 (FT4)", displayName: "Free Thyroxine (FT4)", department: "Endocrinology", panelName: "Thyroid Function Test (TFT)", subheading: "Thyroid Hormones", resultType: "NUMERIC", unit: "ng/dL", referenceRange: "0.93 - 1.7", method: "Chemiluminescent Immunoassay (CLIA)", displayOrder: 2, active: true, priceNpr: 600 },
  { id: "p31", name: "TSH", displayName: "Thyroid Stimulating Hormone (TSH)", department: "Endocrinology", panelName: "Thyroid Function Test (TFT)", subheading: "Thyroid Hormones", resultType: "NUMERIC", unit: "uIU/mL", referenceRange: "0.27 - 4.2", method: "Chemiluminescent Immunoassay (CLIA)", displayOrder: 3, active: true, priceNpr: 600 },
];

const INITIAL_HIERARCHICAL_CATALOGUE: TestParameter[] = (() => {
  const existingNames = new Set(DEFAULT_HIERARCHICAL_CATALOGUE.map((p) => p.name.toLowerCase()));
  const merged = [...DEFAULT_HIERARCHICAL_CATALOGUE];
  OFFICIAL_MEDIMASTER_PRICE_LIST.forEach((item, idx) => {
    if (!existingNames.has(item.productName.toLowerCase())) {
      merged.push({
        id: `medimaster_${item.sn}`,
        name: item.productName,
        displayName: item.altName || item.productName,
        department: item.category || "Biochemistry",
        panelName: item.category === "Hematology" ? "Hematology Panel" : undefined,
        subheading: undefined,
        resultType: "NUMERIC",
        unit: item.unit || "mg/dL",
        referenceRange: item.normalRange || "Standard Normal",
        method: "Automated Clinical Chemistry",
        displayOrder: 100 + idx,
        active: true,
        priceNpr: item.rate,
      });
    }
  });
  return merged;
})();

export function HierarchicalLabCatalogueManager({
  canManage = true,
}: {
  canManage?: boolean;
}) {
  const [parameters, setParameters] = useState<TestParameter[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("ale_lab_catalogue_hierarchy");
        if (saved) return JSON.parse(saved);
      } catch {}
    }
    return INITIAL_HIERARCHICAL_CATALOGUE;
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDept, setSelectedDept] = useState<string>("ALL");
  const [collapsedPanels, setCollapsedPanels] = useState<Record<string, boolean>>({});
  const [editingParam, setEditingParam] = useState<TestParameter | null>(null);
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [saveNotice, setSaveNotice] = useState("");

  // Hierarchy departments list
  const departments = useMemo(() => {
    return Array.from(new Set(parameters.map((p) => p.department))).sort();
  }, [parameters]);

  // Filtered parameters
  const filtered = useMemo(() => {
    return parameters.filter((p) => {
      const matchDept = selectedDept === "ALL" || p.department === selectedDept;
      const q = searchQuery.toLowerCase();
      const matchQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.displayName && p.displayName.toLowerCase().includes(q)) ||
        (p.panelName && p.panelName.toLowerCase().includes(q)) ||
        (p.subheading && p.subheading.toLowerCase().includes(q));
      return matchDept && matchQuery;
    });
  }, [parameters, selectedDept, searchQuery]);

  // Group by Department -> Panel -> Subheading
  const groupedHierarchy = useMemo(() => {
    const map: Record<string, Record<string, Record<string, TestParameter[]>>> = {};

    filtered.forEach((item) => {
      const dept = item.department || "Other";
      const panel = item.panelName || "Individual Tests";
      const sub = item.subheading || "General Parameters";

      if (!map[dept]) map[dept] = {};
      if (!map[dept][panel]) map[dept][panel] = {};
      if (!map[dept][panel][sub]) map[dept][panel][sub] = [];

      map[dept][panel][sub].push(item);
    });

    return map;
  }, [filtered]);

  function persistCatalogue(updated: TestParameter[]) {
    setParameters(updated);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("ale_lab_catalogue_hierarchy", JSON.stringify(updated));
      } catch {}
    }
    setSaveNotice("Laboratory Catalogue configuration updated.");
    setTimeout(() => setSaveNotice(""), 3500);
  }

  function handleTogglePanel(panelKey: string) {
    setCollapsedPanels((prev) => ({ ...prev, [panelKey]: !prev[panelKey] }));
  }

  function handleSaveParameter(item: TestParameter) {
    const idx = parameters.findIndex((p) => p.id === item.id);
    let next: TestParameter[];
    if (idx >= 0) {
      next = [...parameters];
      next[idx] = item;
    } else {
      next = [...parameters, { ...item, id: `param_${Date.now()}` }];
    }
    persistCatalogue(next);
    setEditingParam(null);
    setIsNewModalOpen(false);
  }

  function handleDeleteParameter(id: string) {
    if (!confirm("Are you sure you want to remove this test parameter?")) return;
    persistCatalogue(parameters.filter((p) => p.id !== id));
  }

  return (
    <div className="hierarchical-catalogue-container">
      {/* HEADER & SUMMARY BAR */}
      <div className="catalogue-toolbar">
        <div className="toolbar-left">
          <div className="catalogue-icon-badge">
            <FolderTree size={20} />
          </div>
          <div>
            <h3>Hierarchical Laboratory Test Catalogue</h3>
            <p>
              Department → Main Test / Panel → Subcategory → Parameters (with Result Type, Unit, Reference Range, and Method)
            </p>
          </div>
        </div>

        <div className="toolbar-actions">
          {canManage && (
            <button
              type="button"
              className="cal-primary-btn"
              onClick={() => {
                setEditingParam({
                  id: "",
                  name: "",
                  displayName: "",
                  department: "Biochemistry",
                  panelName: "",
                  subheading: "",
                  resultType: "NUMERIC",
                  unit: "mg/dL",
                  referenceRange: "",
                  method: "",
                  displayOrder: 1,
                  active: true,
                });
                setIsNewModalOpen(true);
              }}
            >
              <Plus size={15} />
              <span>Add Test Parameter</span>
            </button>
          )}
        </div>
      </div>

      {saveNotice && (
        <div className="mobile-received-banner" style={{ margin: "14px 0" }}>
          <CheckCircle2 size={16} className="text-emerald" />
          <span>{saveNotice}</span>
        </div>
      )}

      {/* FILTER CONTROLS */}
      <div className="catalogue-filter-bar">
        <div className="catalogue-search-box">
          <Search size={15} className="text-slate-400" />
          <input
            type="text"
            placeholder="Search department, panel (e.g. CBC, RFT, LFT), or parameter name…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="department-filter-pills">
          <button
            type="button"
            className={`pill-btn ${selectedDept === "ALL" ? "active" : ""}`}
            onClick={() => setSelectedDept("ALL")}
          >
            All Departments ({parameters.length})
          </button>
          {departments.map((dept) => (
            <button
              key={dept}
              type="button"
              className={`pill-btn ${selectedDept === dept ? "active" : ""}`}
              onClick={() => setSelectedDept(dept)}
            >
              {dept} ({parameters.filter((p) => p.department === dept).length})
            </button>
          ))}
        </div>
      </div>

      {/* HIERARCHICAL TREE VIEW */}
      <div className="catalogue-tree-view">
        {Object.keys(groupedHierarchy).length === 0 ? (
          <div className="empty-catalogue-box">
            <FlaskConical size={32} className="text-slate-300" />
            <p>No test parameters found matching your search filter.</p>
          </div>
        ) : (
          Object.entries(groupedHierarchy).map(([dept, panels]) => (
            <div key={dept} className="department-node">
              <div className="department-node-header">
                <span className="node-icon">🏛️</span>
                <h4>Department of {dept}</h4>
                <span className="count-pill">
                  {Object.values(panels).reduce(
                    (total, subs) =>
                      total + Object.values(subs).reduce((sTotal, items) => sTotal + items.length, 0),
                    0
                  )}{" "}
                  parameters
                </span>
              </div>

              <div className="panels-container">
                {Object.entries(panels).map(([panelName, subheadings]) => {
                  const panelKey = `${dept}_${panelName}`;
                  const isCollapsed = Boolean(collapsedPanels[panelKey]);
                  const panelItemCount = Object.values(subheadings).reduce(
                    (acc, arr) => acc + arr.length,
                    0
                  );

                  return (
                    <div key={panelName} className="panel-node">
                      <div
                        className="panel-node-header"
                        onClick={() => handleTogglePanel(panelKey)}
                      >
                        <div className="panel-title-area">
                          {isCollapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
                          <Layers size={16} className="text-blue-600" />
                          <strong>{panelName}</strong>
                          <span className="panel-badge-count">{panelItemCount} tests</span>
                        </div>
                        <span className="panel-toggle-hint">
                          {isCollapsed ? "Click to expand" : "Click to collapse"}
                        </span>
                      </div>

                      {!isCollapsed && (
                        <div className="panel-content">
                          {Object.entries(subheadings).map(([subheading, items]) => (
                            <div key={subheading} className="subheading-group">
                              <div className="subheading-title-row">
                                <span className="subheading-dot" />
                                <h5>{subheading}</h5>
                                <span className="sub-count">{items.length} items</span>
                              </div>

                              <div className="parameters-table-wrap">
                                <table className="catalogue-table">
                                  <thead>
                                    <tr>
                                      <th>Order</th>
                                      <th>Parameter / Test Name</th>
                                      <th>Type</th>
                                      <th>Unit</th>
                                      <th>Reference Range</th>
                                      <th>Method</th>
                                      <th>Status</th>
                                      {canManage && <th>Actions</th>}
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {items
                                      .sort((a, b) => a.displayOrder - b.displayOrder)
                                      .map((param) => (
                                        <tr key={param.id} className={!param.active ? "row-inactive" : ""}>
                                          <td className="col-order">#{param.displayOrder}</td>
                                          <td className="col-name">
                                            <strong>{param.name}</strong>
                                            {param.displayName && param.displayName !== param.name && (
                                              <small className="alt-display-name">
                                                (Report title: {param.displayName})
                                              </small>
                                            )}
                                          </td>
                                          <td className="col-type">
                                            <span className="type-chip">{param.resultType}</span>
                                          </td>
                                          <td className="col-unit">{param.unit || "—"}</td>
                                          <td className="col-range">
                                            <code>{param.referenceRange || "—"}</code>
                                          </td>
                                          <td className="col-method">{param.method || "Standard"}</td>
                                          <td className="col-status">
                                            <span className={`status-pill ${param.active ? "active" : "inactive"}`}>
                                              {param.active ? "Active" : "Inactive"}
                                            </span>
                                          </td>
                                          {canManage && (
                                            <td className="col-actions">
                                              <button
                                                type="button"
                                                className="btn-action-icon edit"
                                                onClick={() => {
                                                  setEditingParam(param);
                                                  setIsNewModalOpen(true);
                                                }}
                                                title="Edit parameter details"
                                              >
                                                <Edit2 size={13} />
                                              </button>
                                              <button
                                                type="button"
                                                className="btn-action-icon delete"
                                                onClick={() => handleDeleteParameter(param.id)}
                                                title="Remove parameter"
                                              >
                                                <Trash2 size={13} />
                                              </button>
                                            </td>
                                          )}
                                        </tr>
                                      ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* PARAMETER EDIT / CREATE MODAL */}
      {isNewModalOpen && editingParam && (
        <div className="cal-modal-backdrop" onClick={() => setIsNewModalOpen(false)}>
          <div
            className="cal-modal catalogue-param-modal"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: "620px" }}
          >
            <div className="cal-modal-head">
              <h3>{editingParam.id ? "Edit Test Parameter" : "Add New Test Parameter"}</h3>
              <button
                type="button"
                className="cal-close-btn"
                onClick={() => setIsNewModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveParameter(editingParam);
              }}
              className="cal-modal-form"
            >
              <div className="form-row">
                <div className="form-group">
                  <label>Department / Category *</label>
                  <select
                    value={editingParam.department}
                    onChange={(e) => setEditingParam({ ...editingParam, department: e.target.value })}
                    required
                  >
                    <option value="Haematology">Haematology</option>
                    <option value="Biochemistry">Biochemistry</option>
                    <option value="Endocrinology">Endocrinology</option>
                    <option value="Immunology">Immunology</option>
                    <option value="Microbiology">Microbiology</option>
                    <option value="Clinical Pathology">Clinical Pathology</option>
                    <option value="Dental Lab Work">Dental Lab Work</option>
                    <option value="Radiology/Imaging">Radiology/Imaging</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Main Test / Panel (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. CBC, RFT, LFT, Lipid Profile"
                    value={editingParam.panelName || ""}
                    onChange={(e) => setEditingParam({ ...editingParam, panelName: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Subcategory / Grouping Heading (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Differential Count, RBC Indices, Electrolytes"
                  value={editingParam.subheading || ""}
                  onChange={(e) => setEditingParam({ ...editingParam, subheading: e.target.value })}
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Parameter Name *</label>
                  <input
                    type="text"
                    placeholder="e.g. Haemoglobin (Hb)"
                    value={editingParam.name}
                    onChange={(e) => setEditingParam({ ...editingParam, name: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Display Name in Official Report</label>
                  <input
                    type="text"
                    placeholder="e.g. Haemoglobin"
                    value={editingParam.displayName || ""}
                    onChange={(e) => setEditingParam({ ...editingParam, displayName: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Result Data Type</label>
                  <select
                    value={editingParam.resultType}
                    onChange={(e) =>
                      setEditingParam({
                        ...editingParam,
                        resultType: e.target.value as TestParameter["resultType"],
                      })
                    }
                  >
                    <option value="NUMERIC">Numeric (e.g. 12.5)</option>
                    <option value="TEXT">Text Findings</option>
                    <option value="QUALITATIVE">Qualitative (Positive/Negative/Reactive)</option>
                    <option value="RANGE">Range Match</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Reporting Unit</label>
                  <input
                    type="text"
                    placeholder="e.g. g/dL, mg/dL, /cumm, %"
                    value={editingParam.unit}
                    onChange={(e) => setEditingParam({ ...editingParam, unit: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Reference Range</label>
                  <input
                    type="text"
                    placeholder="e.g. 12.0 - 17.5, < 200, Negative"
                    value={editingParam.referenceRange}
                    onChange={(e) => setEditingParam({ ...editingParam, referenceRange: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label>Analytical Method</label>
                  <input
                    type="text"
                    placeholder="e.g. Photometric, ISE, IFCC, CLIA"
                    value={editingParam.method}
                    onChange={(e) => setEditingParam({ ...editingParam, method: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Display Order / Position</label>
                  <input
                    type="number"
                    min={1}
                    value={editingParam.displayOrder}
                    onChange={(e) => setEditingParam({ ...editingParam, displayOrder: Number(e.target.value) })}
                  />
                </div>

                <div className="form-group" style={{ display: "flex", alignItems: "center", gap: "10px", marginTop: "24px" }}>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={editingParam.active}
                      onChange={(e) => setEditingParam({ ...editingParam, active: e.target.checked })}
                    />
                    <strong>Active in Catalogue &amp; Report</strong>
                  </label>
                </div>
              </div>

              <div className="modal-actions" style={{ marginTop: "20px" }}>
                <button
                  type="button"
                  className="cal-btn-secondary"
                  onClick={() => setIsNewModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="cal-primary-btn">
                  <Save size={15} />
                  <span>Save Parameter</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
