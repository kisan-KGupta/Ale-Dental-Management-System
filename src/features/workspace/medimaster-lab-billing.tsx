"use client";
import {BsDate} from "@/components/bs-date";


import React, { useState, useMemo } from "react";
import {
  RotateCcw,
  Save,
  FolderOpen,
  List,
  Plus,
  Trash2,
  Search,
  Calendar,
  User,
  Tag,
  CheckCircle2,
  AlertCircle,
  FileText,
  HelpCircle,
  X,
  Building2,
} from "lucide-react";
import { adToBs } from "@/lib/bikram-sambat";
import { SpecimenLabelPrint, type SpecimenLabelData } from "./lab-specimen-label-print";
import { ProfessionalInvoicePrint } from "./billing-invoice-print";
import { OFFICIAL_MEDIMASTER_PRICE_LIST } from "./medimaster-test-catalog";
import "./medimaster-lab-billing.css";

type InvoicePrintData = Parameters<typeof ProfessionalInvoicePrint>[0]["invoice"];

export interface LabTestCatalogItem {
  id: string;
  name: string;
  category: "Pathology" | "Dental Lab" | "Radiology";
  rate: number; // in NPR
  sampleType?: string;
}

export const MEDIMASTER_SAMPLE_CATALOG: LabTestCatalogItem[] = OFFICIAL_MEDIMASTER_PRICE_LIST.map((t) => ({
  id: `test-${t.sn}`,
  name: t.productName,
  category: t.category === "Dental Lab" ? "Dental Lab" : t.category === "Radiology" ? "Radiology" : "Pathology",
  rate: t.rate,
  sampleType: t.sampleType,
}));

export const MEDIMASTER_REFERRALS = [
  "ALE MEDICAL HALL",
  "Bhupu Sainik Dental Pvt. Ltd.",
  "Dr. Manoj Ale",
  "Dr. Barsha Thapa",
  "Dr. Bishnu Poudel",
  "Dr. Binek Neupane",
  "Dr. Gyanendra Jha",
  "Gyan Hari Mera Sini",
  "Self / Walk-in",
];

interface BillParticularRow {
  id: string;
  particular: string;
  rate: number;
  qty: number;
  amount: number;
  remarks: string;
  sampleType?: string;
}

export interface SavedMediMasterBill {
  id: string;
  voucherNo: string;
  dateAd: string;
  mitiBs: string;
  patientId: string;
  patientName: string;
  gender: string;
  age: string;
  ageType: string;
  address: string;
  mobile: string;
  referredBy: string;
  ssfId: string;
  appNo: string;
  particulars: BillParticularRow[];
  basicTotal: number;
  discountPercent: number;
  discountAmount: number;
  roundOff: number;
  netAmount: number;
  paidAmount: number;
  dueAmount: number;
  paymentMode: string;
  remarks: string;
  timestamp: string;
}

interface MediMasterLabBillingProps {
  branchName?: string;
  patientList?: { id: string; name: string; patientNumber: string; phone?: string | null }[];
  todayAppointments?: { id: string; patientName: string; patientNumber: string; time: string; doctorName: string }[];
  onBillCreated?: (bill: SavedMediMasterBill) => void;
}

export function MediMasterLabBilling({
  branchName = "ALE MEDICAL HALL & ALE DENTAL CLINIC - 115",
  patientList = [],
  todayAppointments = [],
  onBillCreated,
}: MediMasterLabBillingProps) {
  // Navigation view: General Billing Desk vs Detailed Breakdown Table
  const [currentView, setCurrentView] = useState<"desk" | "breakdown">("desk");

  // Voucher Counter
  const [voucherCounter, setVoucherCounter] = useState(1020);
  const currentVoucherNo = `AL/0${voucherCounter}/B`;

  // Date states (Default today = 2026-11-04)
  const todayAd = "2026-11-04";
  const [dateAd, setDateAd] = useState(todayAd);
  const [mitiBs, setMitiBs] = useState("18-07-2083");

  // Sync Bikram Sambat Miti automatically when Date changes
  function handleDateAdChange(newAd: string) {
    setDateAd(newAd);
    try {
      const bs = adToBs(newAd);
      if (bs) {
        const dd = String(bs.day).padStart(2, "0");
        const mm = String(bs.month).padStart(2, "0");
        setMitiBs(`${dd}-${mm}-${bs.year}`);
      }
    } catch {
      // fallback
    }
  }

  // Patient Demographic Fields
  const [searchPatientText, setSearchPatientText] = useState("");
  const [patientId, setPatientId] = useState("AL/01014/P");
  const [patientName, setPatientName] = useState("");
  const [address, setAddress] = useState("");
  const [mobile, setMobile] = useState("");
  const [gender, setGender] = useState("M");
  const [age, setAge] = useState("");
  const [ageType, setAgeType] = useState("Y");
  const [referredByList, setReferredByList] = useState(MEDIMASTER_REFERRALS);
  const [referredBy, setReferredBy] = useState("Bhupu Sainik Dental Pvt. Ltd.");

  // Right Side Lookup / Shortcuts
  const [activeRightTab, setActiveRightTab] = useState<"patient" | "profile" | "test">("patient");
  const [ssfId, setSsfId] = useState("");
  const [appNo, setAppNo] = useState("");
  const [patientBalance, setPatientBalance] = useState(0);

  // Particulars Table Line Items
  const [rows, setRows] = useState<BillParticularRow[]>([
    {
      id: "row-1",
      particular: "Blood Sugar (R)",
      rate: 100,
      qty: 1,
      amount: 100,
      remarks: "Fasting sample",
      sampleType: "Fluoride Blood (Gray)",
    },
    {
      id: "row-2",
      particular: "VITAMIN D (VIT.D)",
      rate: 3000,
      qty: 1,
      amount: 3000,
      remarks: "Bone & joint evaluation",
      sampleType: "Serum Clot (Yellow/Red)",
    },
  ]);

  // Financial Totals
  const [discountPercent, setDiscountPercent] = useState<number | "">(0);
  const [discountAmount, setDiscountAmount] = useState<number | "">(0);
  const [roundOff, setRoundOff] = useState<number>(0);
  const [paidAmount, setPaidAmount] = useState<number | "">("");
  const [paymentMode, setPaymentMode] = useState("Cash");
  const [billRemarks, setBillRemarks] = useState("");
  const [printInvoiceChecked, setPrintInvoiceChecked] = useState(true);
  const [printLabelChecked, setPrintLabelChecked] = useState(false);
  const [disableProxyChecked, setDisableProxyChecked] = useState(false);

  // Modals & Notices
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [showLabelModal, setShowLabelModal] = useState(false);
  const [labelModalData, setLabelModalData] = useState<SpecimenLabelData | null>(null);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [createdInvoiceData, setCreatedInvoiceData] = useState<InvoicePrintData | null>(null);
  const [showAppointmentsModal, setShowAppointmentsModal] = useState(false);
  const [showAddReferralModal, setShowAddReferralModal] = useState(false);
  const [newReferralName, setNewReferralName] = useState("");

  // Existing Bills for Detailed Breakdown (Seeded with screenshots 1, 3 data)
  const [historicalBills, setHistoricalBills] = useState<SavedMediMasterBill[]>([
    {
      id: "bill-960",
      voucherNo: "AL/00960/B",
      dateAd: "18/10/2026",
      mitiBs: "01-07-2083",
      patientId: "AL/00940/P",
      patientName: "Ms. Karma Dhami",
      gender: "F",
      age: "56",
      ageType: "Y",
      address: "Butwal-6",
      mobile: "9847012345",
      referredBy: "ALE MEDICAL HALL",
      ssfId: "",
      appNo: "",
      particulars: [{ id: "p1", particular: "Blood Sugar (R)", rate: 100, qty: 1, amount: 100, remarks: "" }],
      basicTotal: 1300,
      discountPercent: 0,
      discountAmount: 0,
      roundOff: 0,
      netAmount: 1300,
      paidAmount: 1300,
      dueAmount: 0,
      paymentMode: "Cash",
      remarks: "Cleared",
      timestamp: "2026-10-18T10:30:00Z",
    },
    {
      id: "bill-961",
      voucherNo: "AL/00961/B",
      dateAd: "18/10/2026",
      mitiBs: "01-07-2083",
      patientId: "AL/00941/P",
      patientName: "Mr. Guru Prasad Subedi",
      gender: "M",
      age: "85",
      ageType: "Y",
      address: "Drivertole, Tilottama",
      mobile: "9857023456",
      referredBy: "ALE MEDICAL HALL",
      ssfId: "",
      appNo: "",
      particulars: [{ id: "p2", particular: "Complete Blood Count", rate: 650, qty: 1, amount: 650, remarks: "" }],
      basicTotal: 1300,
      discountPercent: 0,
      discountAmount: 0,
      roundOff: 0,
      netAmount: 1300,
      paidAmount: 1300,
      dueAmount: 0,
      paymentMode: "Cash",
      remarks: "Paid",
      timestamp: "2026-10-18T11:15:00Z",
    },
    {
      id: "bill-962",
      voucherNo: "AL/00962/B",
      dateAd: "23/10/2026",
      mitiBs: "06-07-2083",
      patientId: "AL/00942/P",
      patientName: "Mr. Bir Bahadur Thapa",
      gender: "M",
      age: "38",
      ageType: "Y",
      address: "Manigram",
      mobile: "9867034567",
      referredBy: "Bhupu Sainik Dental Pvt. Ltd.",
      ssfId: "",
      appNo: "",
      particulars: [{ id: "p3", particular: "Dental Radiograph (RVG)", rate: 400, qty: 1, amount: 400, remarks: "" }],
      basicTotal: 2200,
      discountPercent: 0,
      discountAmount: 0,
      roundOff: 0,
      netAmount: 2200,
      paidAmount: 2200,
      dueAmount: 0,
      paymentMode: "Cash",
      remarks: "",
      timestamp: "2026-10-23T09:20:00Z",
    },
    {
      id: "bill-963",
      voucherNo: "AL/00963/B",
      dateAd: "23/10/2026",
      mitiBs: "06-07-2083",
      patientId: "AL/00943/P",
      patientName: "Mr. Sushant Rana",
      gender: "M",
      age: "21",
      ageType: "Y",
      address: "Kalikanagar, Butwal",
      mobile: "9812045678",
      referredBy: "Bhupu Sainik Dental Pvt. Ltd.",
      ssfId: "",
      appNo: "",
      particulars: [{ id: "p4", particular: "Zirconia Crown Single Unit", rate: 6500, qty: 1, amount: 6500, remarks: "" }],
      basicTotal: 2200,
      discountPercent: 0,
      discountAmount: 0,
      roundOff: 0,
      netAmount: 2200,
      paidAmount: 2200,
      dueAmount: 0,
      paymentMode: "Cash",
      remarks: "",
      timestamp: "2026-10-23T10:45:00Z",
    },
    {
      id: "bill-964",
      voucherNo: "AL/00964/B",
      dateAd: "23/10/2026",
      mitiBs: "06-07-2083",
      patientId: "AL/00944/P",
      patientName: "Ms. Dilmaya Baral",
      gender: "F",
      age: "48",
      ageType: "Y",
      address: "Devdaha-4",
      mobile: "9847123987",
      referredBy: "Bhupu Sainik Dental Pvt. Ltd.",
      ssfId: "",
      appNo: "",
      particulars: [{ id: "p5", particular: "VITAMIN D (VIT.D)", rate: 3000, qty: 1, amount: 3000, remarks: "" }],
      basicTotal: 2800,
      discountPercent: 0,
      discountAmount: 0,
      roundOff: 0,
      netAmount: 2800,
      paidAmount: 2800,
      dueAmount: 0,
      paymentMode: "Cash",
      remarks: "",
      timestamp: "2026-10-23T14:10:00Z",
    },
  ]);

  // Calculations
  const basicTotal = useMemo(() => {
    return rows.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
  }, [rows]);

  const calculatedDiscountAmt = useMemo(() => {
    if (typeof discountAmount === "number" && discountAmount > 0) return discountAmount;
    if (typeof discountPercent === "number" && discountPercent > 0) {
      return Math.round((basicTotal * discountPercent) / 100);
    }
    return 0;
  }, [basicTotal, discountPercent, discountAmount]);

  const netAmount = useMemo(() => {
    const val = basicTotal - calculatedDiscountAmt + roundOff;
    return Math.max(0, val);
  }, [basicTotal, calculatedDiscountAmt, roundOff]);

  const effectivePaidAmount = useMemo(() => {
    if (paidAmount === "") return netAmount;
    return Number(paidAmount) || 0;
  }, [paidAmount, netAmount]);

  const refDue = useMemo(() => {
    return Math.max(0, netAmount - effectivePaidAmount);
  }, [netAmount, effectivePaidAmount]);

  // Handlers for particulars table
  function handleParticularChange(index: number, selectedName: string) {
    const found = MEDIMASTER_SAMPLE_CATALOG.find((c) => c.name === selectedName);
    setRows((prev) => {
      const next = [...prev];
      if (next[index]) {
        next[index] = {
          ...next[index],
          particular: selectedName,
          rate: found ? found.rate : next[index].rate,
          amount: (found ? found.rate : next[index].rate) * (next[index].qty || 1),
          sampleType: found?.sampleType || next[index].sampleType,
        };
      }
      return next;
    });
  }

  function handleRateChange(index: number, rate: number) {
    setRows((prev) => {
      const next = [...prev];
      if (next[index]) {
        next[index] = {
          ...next[index],
          rate,
          amount: rate * (next[index].qty || 1),
        };
      }
      return next;
    });
  }

  function handleQtyChange(index: number, qty: number) {
    setRows((prev) => {
      const next = [...prev];
      if (next[index]) {
        next[index] = {
          ...next[index],
          qty,
          amount: (next[index].rate || 0) * qty,
        };
      }
      return next;
    });
  }

  function handleRemarksChange(index: number, remarks: string) {
    setRows((prev) => {
      const next = [...prev];
      if (next[index]) {
        next[index] = { ...next[index], remarks };
      }
      return next;
    });
  }

  function handleAddRow() {
    setRows((prev) => [
      ...prev,
      {
        id: `row-${Date.now()}`,
        particular: "",
        rate: 0,
        qty: 1,
        amount: 0,
        remarks: "",
      },
    ]);
  }

  function handleDeleteRow(index: number) {
    if (rows.length <= 1) {
      setRows([
        {
          id: `row-${Date.now()}`,
          particular: "",
          rate: 0,
          qty: 1,
          amount: 0,
          remarks: "",
        },
      ]);
      return;
    }
    setRows((prev) => prev.filter((_, i) => i !== index));
  }

  // Quick Patient Search Match
  function handleSelectPatientFromSearch(p: { id: string; name: string; patientNumber: string; phone?: string | null }) {
    setPatientId(p.patientNumber || p.id);
    setPatientName(p.name);
    if (p.phone) setMobile(p.phone);
    setSearchPatientText("");
  }

  // Today's Appointment Quick Selector
  function handleSelectAppointment(apt: { patientName: string; patientNumber: string; doctorName: string }) {
    setPatientName(apt.patientName);
    setPatientId(apt.patientNumber);
    setAppNo(apt.patientNumber);
    if (apt.doctorName) {
      setReferredBy(apt.doctorName);
    }
    setShowAppointmentsModal(false);
    setNotice(`Loaded appointment for ${apt.patientName}`);
  }

  // Add Referral Partner Modal handler
  function handleAddNewReferral() {
    if (!newReferralName.trim()) return;
    setReferredByList((prev) => [...prev, newReferralName.trim()]);
    setReferredBy(newReferralName.trim());
    setNewReferralName("");
    setShowAddReferralModal(false);
  }

  // Reset form for "New" button
  function handleResetForm() {
    setVoucherCounter((prev) => prev + 1);
    setPatientName("");
    setAddress("");
    setMobile("");
    setAge("");
    setGender("M");
    setAgeType("Y");
    setSsfId("");
    setAppNo("");
    setRows([
      {
        id: `row-${Date.now()}`,
        particular: "Blood Sugar (R)",
        rate: 100,
        qty: 1,
        amount: 100,
        remarks: "",
        sampleType: "Fluoride Blood (Gray)",
      },
    ]);
    setDiscountPercent(0);
    setDiscountAmount(0);
    setPaidAmount("");
    setBillRemarks("");
    setNotice("New billing voucher initialized.");
  }

  // Save Bill Action
  function handleSaveBill() {
    setError("");
    if (!patientName.trim()) {
      setError("Please specify the patient name before saving the billing voucher.");
      return;
    }

    if (rows.length === 0 || rows.every((r) => !r.particular)) {
      setError("Please add at least one lab test or particular line item.");
      return;
    }

    const newBill: SavedMediMasterBill = {
      id: `bill-${Date.now()}`,
      voucherNo: currentVoucherNo,
      dateAd,
      mitiBs,
      patientId: patientId || "AL/01014/P",
      patientName,
      gender,
      age: age || "—",
      ageType,
      address: address || "Local",
      mobile: mobile || "N/A",
      referredBy,
      ssfId,
      appNo,
      particulars: rows.filter((r) => r.particular),
      basicTotal,
      discountPercent: typeof discountPercent === "number" ? discountPercent : 0,
      discountAmount: calculatedDiscountAmt,
      roundOff,
      netAmount,
      paidAmount: effectivePaidAmount,
      dueAmount: refDue,
      paymentMode,
      remarks: billRemarks,
      timestamp: new Date().toISOString(),
    };

    setHistoricalBills((prev) => [newBill, ...prev]);
    onBillCreated?.(newBill);

    // If print label is checked, open specimen tube label modal
    if (printLabelChecked) {
      const tests = rows.map((r) => r.particular).filter(Boolean);
      const sampleTypes = rows.map((r) => r.sampleType).filter(Boolean);
      setLabelModalData({
        voucherNo: currentVoucherNo,
        miti: mitiBs,
        patientName,
        patientNumber: patientId,
        age: age || "25",
        ageType,
        gender,
        sampleType: sampleTypes[0] || "—",
        tests,
        referredBy,
        branchName,
      });
      setShowLabelModal(true);
    }

    // If print invoice is checked, generate invoice data
    if (printInvoiceChecked) {
      setCreatedInvoiceData({
        id: `inv-${Date.now()}`,
        reference: currentVoucherNo,
        branchName,
        patientName,
        patientNumber: patientId,
        invoiceDate: dateAd,
        category: "LAB",
        lines: rows.map((r, i) => ({
          id: `line-${i}`,
          serviceCode: `LAB-${i + 1}`,
          description: r.particular,
          quantity: r.qty,
          unitPricePaisa: String(r.rate * 100),
          totalPaisa: String(r.amount * 100),
        })),
        subtotalPaisa: String(basicTotal * 100),
        discountPaisa: String(calculatedDiscountAmt * 100),
        totalPaisa: String(netAmount * 100),
        paidPaisa: String(effectivePaidAmount * 100),
        outstandingPaisa: String(refDue * 100),
        receipts: effectivePaidAmount > 0 ? [
          {
            id: `rec-${currentVoucherNo}`,
            reference: `REC-${currentVoucherNo}`,
            amountPaisa: String(effectivePaidAmount * 100),
            method: paymentMode,
            receivedBy: "Reception",
            paidDate: dateAd,
          }
        ] : [],
      });
      setShowInvoiceModal(true);
    }

    setNotice(`Billing Voucher ${currentVoucherNo} saved successfully! Amount: NPR ${netAmount.toLocaleString()}`);
    setVoucherCounter((prev) => prev + 1);
  }

  return (
    <div className="mm-billing-wrapper">
      {/* TOP HEADER / ACTION BAR */}
      <div className="mm-top-bar">
        <div className="mm-breadcrumb">
          <span className="root">Billing /</span>
          <span>General Billing</span>
          <span style={{ fontSize: "12px", background: "#e0f2fe", color: "#0369a1", padding: "2px 8px", borderRadius: "12px", marginLeft: "6px" }}>
            MediMaster Sync Desk
          </span>
        </div>

        <div className="mm-actions">
          <button type="button" className="mm-btn-action mm-btn-refresh" onClick={() => setNotice("Data synchronized with clinic server.")} title="Refresh desk">
            <RotateCcw size={14} />
          </button>
          <button type="button" className="mm-btn-action mm-btn-draft" onClick={() => setNotice("Voucher saved to local drafts.")}>
            <Save size={14} />
            <span>Save Draft</span>
          </button>
          <button type="button" className="mm-btn-action mm-btn-load" onClick={() => setNotice("Drafts loaded.")}>
            <FolderOpen size={14} />
            <span>Load Draft</span>
          </button>
          <button
            type="button"
            className="mm-btn-action mm-btn-list"
            onClick={() => setCurrentView((prev) => (prev === "desk" ? "breakdown" : "desk"))}
          >
            <List size={14} />
            <span>{currentView === "desk" ? "List Breakdown" : "General Billing"}</span>
          </button>
          <button type="button" className="mm-btn-action mm-btn-new" onClick={handleResetForm}>
            <Plus size={14} />
            <span>New</span>
          </button>
        </div>
      </div>

      {/* FEEDBACK ALERTS */}
      {error && (
        <div className="lab-alert error" style={{ margin: "0 0 12px 0" }}>
          <AlertCircle size={16} />
          <span>{error}</span>
          <button type="button" onClick={() => setError("")} style={{ marginLeft: "auto", background: "none", border: "none", cursor: "pointer" }}>
            <X size={14} />
          </button>
        </div>
      )}
      {notice && (
        <div className="lab-alert notice" style={{ margin: "0 0 12px 0" }}>
          <CheckCircle2 size={16} />
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice("")} style={{ marginLeft: "auto", background: "none", border: "none", cursor: "pointer" }}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* VIEW 1: GENERAL BILLING DESK (Matching Screenshot 4) */}
      {currentView === "desk" && (
        <div className="mm-billing-grid">
          {/* LEFT COLUMN: DEMOGRAPHICS + PARTICULARS + TOTALS */}
          <div className="mm-left-col">
            {/* CARD 1: PATIENT DEMOGRAPHICS & HEADER FIELDS */}
            <div className="mm-panel-card">
              {/* Row 1: Search Patient, Voucher No, Date, Miti */}
              <div className="mm-form-row top-header-row">
                <div className="mm-field-group">
                  <label htmlFor="mm-search-patient">Search Patient</label>
                  <div style={{ position: "relative" }}>
                    <input
                      id="mm-search-patient"
                      type="text"
                      placeholder="Search by Name or Id.."
                      value={searchPatientText}
                      onChange={(e) => setSearchPatientText(e.target.value)}
                    />
                    {searchPatientText && patientList.length > 0 && (
                      <div
                        style={{
                          position: "absolute",
                          top: "100%",
                          left: 0,
                          right: 0,
                          background: "#ffffff",
                          border: "1px solid #cbd5e1",
                          borderRadius: "6px",
                          boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                          zIndex: 50,
                          maxHeight: "160px",
                          overflowY: "auto",
                        }}
                      >
                        {patientList
                          .filter((p) =>
                            p.name.toLowerCase().includes(searchPatientText.toLowerCase()) ||
                            p.patientNumber.toLowerCase().includes(searchPatientText.toLowerCase())
                          )
                          .slice(0, 5)
                          .map((p) => (
                            <div
                              key={p.id}
                              onClick={() => handleSelectPatientFromSearch(p)}
                              style={{
                                padding: "6px 10px",
                                fontSize: "12px",
                                borderBottom: "1px solid #f1f5f9",
                                cursor: "pointer",
                              }}
                            >
                              <strong>{p.name}</strong> <span style={{ color: "#64748b" }}>({p.patientNumber})</span>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mm-field-group">
                  <label htmlFor="mm-voucher-no">Voucher No</label>
                  <input id="mm-voucher-no" type="text" className="readonly" readOnly value={currentVoucherNo} />
                </div>

                <div className="mm-field-group">
                  <label htmlFor="mm-date-ad">Date (BS)</label>
                  <BsDate
                    id="mm-date-ad"
                    type="date"
                    value={dateAd}
                    onChange={(e) => handleDateAdChange(e.target.value)}
                  />
                </div>

                <div className="mm-field-group">
                  <label htmlFor="mm-miti-bs">Miti (BS)</label>
                  <input
                    id="mm-miti-bs"
                    type="text"
                    value={mitiBs}
                    onChange={(e) => setMitiBs(e.target.value)}
                    title="Bikram Sambat Miti"
                  />
                </div>
              </div>

              {/* Row 2: Name, Address, Mobile, Gender, Age, AgeType, Referred By */}
              <div className="mm-form-row patient-fields-row">
                <div className="mm-field-group">
                  <label htmlFor="mm-patient-name">Name *</label>
                  <input
                    id="mm-patient-name"
                    type="text"
                    placeholder="Patient Full Name"
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    required
                  />
                </div>

                <div className="mm-field-group">
                  <label htmlFor="mm-address">Address</label>
                  <input
                    id="mm-address"
                    type="text"
                    placeholder="e.g. Butwal, Rupandehi"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>

                <div className="mm-field-group">
                  <label htmlFor="mm-mobile">Mobile No</label>
                  <input
                    id="mm-mobile"
                    type="tel"
                    placeholder="98XXXXXXXX"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                  />
                </div>

                <div className="mm-field-group">
                  <label htmlFor="mm-gender">Gender</label>
                  <select
                    id="mm-gender"
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                  >
                    <option value="M">M</option>
                    <option value="F">F</option>
                    <option value="O">Other</option>
                  </select>
                </div>

                <div className="mm-field-group">
                  <label htmlFor="mm-age">Age</label>
                  <input
                    id="mm-age"
                    type="number"
                    placeholder="35"
                    min="0"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                  />
                </div>

                <div className="mm-field-group">
                  <label htmlFor="mm-age-type">AgeType</label>
                  <select
                    id="mm-age-type"
                    value={ageType}
                    onChange={(e) => setAgeType(e.target.value)}
                  >
                    <option value="Y">Y (Years)</option>
                    <option value="M">M (Months)</option>
                    <option value="D">D (Days)</option>
                  </select>
                </div>

                <div className="mm-field-group">
                  <label htmlFor="mm-referred-by">Referred By</label>
                  <div className="mm-field-with-btn">
                    <select
                      id="mm-referred-by"
                      value={referredBy}
                      onChange={(e) => setReferredBy(e.target.value)}
                    >
                      {referredByList.map((ref) => (
                        <option key={ref} value={ref}>
                          {ref}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="mm-btn-plus"
                      onClick={() => setShowAddReferralModal(true)}
                      title="Add new referral partner"
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* CARD 2: PARTICULARS TABLE */}
            <div className="mm-panel-card">
              <div className="mm-table-container">
                <table className="mm-particulars-table">
                  <thead>
                    <tr>
                      <th style={{ width: "40px", textAlign: "center" }}>#</th>
                      <th style={{ minWidth: "220px" }}>Particular (Lab Test / Item)</th>
                      <th style={{ width: "100px" }}>Rate (NPR)</th>
                      <th style={{ width: "70px" }}>Qty</th>
                      <th style={{ width: "110px" }}>Amount (NPR)</th>
                      <th style={{ minWidth: "150px" }}>Remarks</th>
                      <th style={{ width: "60px", textAlign: "center" }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, idx) => (
                      <tr key={row.id}>
                        <td style={{ textAlign: "center", fontWeight: 700, color: "#64748b" }}>{idx + 1}</td>
                        <td>
                          <select
                            value={row.particular}
                            onChange={(e) => handleParticularChange(idx, e.target.value)}
                            aria-label={`Particular item row ${idx + 1}`}
                          >
                            <option value="">-- Search & Select Particular --</option>
                            <optgroup label="Pathology Lab Tests">
                              {MEDIMASTER_SAMPLE_CATALOG.filter((c) => c.category === "Pathology").map((c) => (
                                <option key={c.id} value={c.name}>
                                  {c.name} (NPR {c.rate.toLocaleString()})
                                </option>
                              ))}
                            </optgroup>
                            <optgroup label="Radiology & Dental Lab">
                              {MEDIMASTER_SAMPLE_CATALOG.filter((c) => c.category !== "Pathology").map((c) => (
                                <option key={c.id} value={c.name}>
                                  {c.name} (NPR {c.rate.toLocaleString()})
                                </option>
                              ))}
                            </optgroup>
                          </select>
                        </td>
                        <td>
                          <input
                            type="number"
                            min="0"
                            value={row.rate || ""}
                            onChange={(e) => handleRateChange(idx, Number(e.target.value) || 0)}
                            aria-label={`Rate for row ${idx + 1}`}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min="1"
                            value={row.qty || 1}
                            onChange={(e) => handleQtyChange(idx, Number(e.target.value) || 1)}
                            aria-label={`Quantity for row ${idx + 1}`}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            className="readonly"
                            readOnly
                            value={row.amount || 0}
                            aria-label={`Amount for row ${idx + 1}`}
                          />
                        </td>
                        <td>
                          <input
                            type="text"
                            placeholder="Optional specimen note.."
                            value={row.remarks || ""}
                            onChange={(e) => handleRemarksChange(idx, e.target.value)}
                            aria-label={`Remarks for row ${idx + 1}`}
                          />
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <button
                            type="button"
                            className="mm-btn-delete-row"
                            onClick={() => handleDeleteRow(idx)}
                            title="Delete row"
                            aria-label={`Delete row ${idx + 1}`}
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <button type="button" className="mm-btn-add-row" onClick={handleAddRow}>
                <Plus size={14} />
                <span>Add New Particular</span>
              </button>
            </div>

            {/* CARD 3: TOTALS & FINANCIAL SUMMARY BAR */}
            <div className="mm-totals-card">
              <div className="mm-totals-row">
                <div className="mm-total-field">
                  <label htmlFor="mm-basic-total">Basic Total</label>
                  <input id="mm-basic-total" type="text" className="calculated" readOnly value={basicTotal} />
                </div>

                <div className="mm-total-field">
                  <label htmlFor="mm-dis-pct">Dis %</label>
                  <input
                    id="mm-dis-pct"
                    type="number"
                    min="0"
                    max="100"
                    placeholder="0"
                    value={discountPercent}
                    onChange={(e) => {
                      const val = e.target.value === "" ? "" : Number(e.target.value);
                      setDiscountPercent(val);
                      if (typeof val === "number") {
                        setDiscountAmount(Math.round((basicTotal * val) / 100));
                      }
                    }}
                  />
                </div>

                <div className="mm-total-field">
                  <label htmlFor="mm-dis-amt">Dis Amt</label>
                  <input
                    id="mm-dis-amt"
                    type="number"
                    min="0"
                    placeholder="0"
                    value={discountAmount}
                    onChange={(e) => {
                      const val = e.target.value === "" ? "" : Number(e.target.value);
                      setDiscountAmount(val);
                      if (typeof val === "number" && basicTotal > 0) {
                        setDiscountPercent(Math.round((val / basicTotal) * 100));
                      }
                    }}
                  />
                </div>

                <div className="mm-total-field">
                  <label htmlFor="mm-round-off">Round off</label>
                  <input
                    id="mm-round-off"
                    type="number"
                    value={roundOff}
                    onChange={(e) => setRoundOff(Number(e.target.value) || 0)}
                  />
                </div>

                <div className="mm-total-field">
                  <label htmlFor="mm-net-amount">Net Amount</label>
                  <input id="mm-net-amount" type="text" className="highlight-net" readOnly value={netAmount} />
                </div>

                <div className="mm-total-field">
                  <label htmlFor="mm-paid-amt">Paid Amt.</label>
                  <input
                    id="mm-paid-amt"
                    type="number"
                    placeholder={String(netAmount)}
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(e.target.value === "" ? "" : Number(e.target.value))}
                  />
                </div>
              </div>

              {/* Bottom Actions Row: Ref Due, Mode, Remarks, Checkboxes & Save */}
              <div className="mm-bottom-actions-row">
                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
                  <div className="mm-total-field" style={{ minWidth: "110px" }}>
                    <label htmlFor="mm-ref-due">Ref. Due</label>
                    <input id="mm-ref-due" type="text" className="highlight-due" readOnly value={refDue} />
                  </div>

                  <div className="mm-total-field" style={{ minWidth: "120px" }}>
                    <label htmlFor="mm-mode">Mode</label>
                    <select
                      id="mm-mode"
                      value={paymentMode}
                      onChange={(e) => setPaymentMode(e.target.value)}
                    >
                      <option value="Cash">Cash</option>
                      <option value="Fonepay / QR">Fonepay / QR</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Cheque">Cheque</option>
                    </select>
                  </div>

                  <div className="mm-total-field" style={{ minWidth: "180px" }}>
                    <label htmlFor="mm-bill-remarks">Remarks</label>
                    <input
                      id="mm-bill-remarks"
                      type="text"
                      placeholder="Remarks.."
                      value={billRemarks}
                      onChange={(e) => setBillRemarks(e.target.value)}
                    />
                  </div>
                </div>

                <div className="mm-checks-group">
                  <label className="mm-checkbox-label" title="Print professional A4/A5 invoice upon saving">
                    <input
                      type="checkbox"
                      checked={printInvoiceChecked}
                      onChange={(e) => setPrintInvoiceChecked(e.target.checked)}
                    />
                    <span>Print Invoice</span>
                  </label>

                  <label className="mm-checkbox-label" title="Print 50mm x 30mm specimen tube barcode sticker">
                    <input
                      type="checkbox"
                      checked={printLabelChecked}
                      onChange={(e) => setPrintLabelChecked(e.target.checked)}
                    />
                    <span>Label</span>
                  </label>

                  <label className="mm-checkbox-label">
                    <input
                      type="checkbox"
                      checked={disableProxyChecked}
                      onChange={(e) => setDisableProxyChecked(e.target.checked)}
                    />
                    <span>Disable proxy</span>
                  </label>

                  <button type="button" className="mm-btn-save" onClick={handleSaveBill}>
                    <CheckCircle2 size={16} />
                    <span>Save Bill</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: PATIENT CARD & LOOKUP SHORTCUTS */}
          <div className="mm-right-col">
            <div className="mm-patient-card-box">
              {/* TABS: Patient, Profile, Test */}
              <div className="mm-patient-tabs">
                <button
                  type="button"
                  className={`mm-patient-tab ${activeRightTab === "patient" ? "active" : ""}`}
                  onClick={() => setActiveRightTab("patient")}
                >
                  <User size={13} />
                  <span>Patient</span>
                </button>
                <button
                  type="button"
                  className={`mm-patient-tab ${activeRightTab === "profile" ? "active" : ""}`}
                  onClick={() => setActiveRightTab("profile")}
                >
                  <FileText size={13} />
                  <span>Profile</span>
                </button>
                <button
                  type="button"
                  className={`mm-patient-tab ${activeRightTab === "test" ? "active" : ""}`}
                  onClick={() => setActiveRightTab("test")}
                >
                  <Tag size={13} />
                  <span>Test</span>
                </button>
              </div>

              <div className="mm-patient-card-body">
                <div className="mm-patient-avatar-row">
                  <div className="mm-avatar-circle">
                    <User size={22} />
                  </div>
                  <div className="mm-patient-name-box">
                    <h4>
                      {patientName || "No patient selected"}
                      {!patientName && <span className="mm-badge-new">NEW</span>}
                    </h4>
                    <span className="mm-patient-no">{patientId || "AL/01014/P"}</span>
                  </div>
                </div>

                <div className="mm-patient-details-list">
                  <div>
                    <span style={{ color: "#64748b" }}>Address:</span>
                    <strong>{address || "-"}</strong>
                  </div>
                  <div>
                    <span style={{ color: "#64748b" }}>Mobile:</span>
                    <strong>{mobile || "-"}</strong>
                  </div>
                  <div>
                    <span style={{ color: "#64748b" }}>Age/Sex:</span>
                    <strong>{age ? `${age} ${ageType}` : "-"} / {gender}</strong>
                  </div>
                </div>

                <div className="mm-balance-box">
                  <span>BALANCE:</span>
                  <span>NPR {patientBalance.toLocaleString()}</span>
                </div>

                {/* SSF Id & Search */}
                <div className="mm-lookup-input-group">
                  <label htmlFor="mm-ssf-id">SSF Id (Social Security Fund Nepal)</label>
                  <div className="mm-input-with-action">
                    <input
                      id="mm-ssf-id"
                      type="text"
                      placeholder="SSF Id.."
                      value={ssfId}
                      onChange={(e) => setSsfId(e.target.value)}
                    />
                    <button type="button" title="Lookup SSF card" onClick={() => setNotice("SSF portal queried.")}>
                      <Search size={14} />
                    </button>
                  </div>
                </div>

                {/* App No & Search */}
                <div className="mm-lookup-input-group">
                  <label htmlFor="mm-app-no">App No (Appointment No)</label>
                  <div className="mm-input-with-action">
                    <input
                      id="mm-app-no"
                      type="text"
                      placeholder="Appointment No.."
                      value={appNo}
                      onChange={(e) => setAppNo(e.target.value)}
                    />
                    <button type="button" title="Lookup appointment" onClick={() => setShowAppointmentsModal(true)}>
                      <Search size={14} />
                    </button>
                  </div>
                </div>

                {/* Today's Appointments Button */}
                <button
                  type="button"
                  className="mm-btn-today-apts"
                  onClick={() => setShowAppointmentsModal(true)}
                >
                  <Calendar size={15} />
                  <span>Today&apos;s Appointments</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: DETAILED BREAKDOWN TABLE (Matching Screenshot 3) */}
      {currentView === "breakdown" && (
        <div className="mm-breakdown-card">
          <div className="mm-breakdown-header">
            <div className="mm-breakdown-title">
              <List size={16} />
              <span>Detailed Breakdown ({historicalBills.length} Records)</span>
            </div>
            <div className="mm-search-box">
              <Search size={14} style={{ color: "#94a3b8", marginRight: "6px" }} />
              <input type="text" placeholder="Search bill, patient.." aria-label="Search detailed breakdown" />
            </div>
          </div>

          <div className="mm-table-container">
            <table className="mm-particulars-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Miti</th>
                  <th>Bill No</th>
                  <th>Patient / Sex / Age</th>
                  <th>Referred By</th>
                  <th style={{ textAlign: "right" }}>Basic Amount</th>
                  <th style={{ textAlign: "right" }}>Discount</th>
                  <th style={{ textAlign: "right" }}>Net Amount</th>
                </tr>
              </thead>
              <tbody>
                {historicalBills.map((b) => (
                  <tr key={b.id}>
                    <td>{b.dateAd}</td>
                    <td>{b.mitiBs}</td>
                    <td style={{ fontWeight: 700, color: "#0369a1", fontFamily: "monospace" }}>{b.voucherNo}</td>
                    <td>
                      {b.patientName} ({b.gender}) {b.age}
                    </td>
                    <td>{b.referredBy}</td>
                    <td style={{ textAlign: "right", fontFamily: "monospace" }}>{b.basicTotal.toLocaleString()}</td>
                    <td style={{ textAlign: "right", fontFamily: "monospace" }}>{b.discountAmount.toLocaleString()}</td>
                    <td style={{ textAlign: "right", fontWeight: 750, color: "#166534", fontFamily: "monospace" }}>
                      {b.netAmount.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ background: "#f8fafc", fontWeight: 800 }}>
                  <td colSpan={5} style={{ textAlign: "right" }}>
                    Totals:
                  </td>
                  <td style={{ textAlign: "right", fontFamily: "monospace" }}>
                    {historicalBills.reduce((acc, x) => acc + x.basicTotal, 0).toLocaleString()}
                  </td>
                  <td style={{ textAlign: "right", fontFamily: "monospace" }}>
                    {historicalBills.reduce((acc, x) => acc + x.discountAmount, 0).toLocaleString()}
                  </td>
                  <td style={{ textAlign: "right", color: "#166534", fontFamily: "monospace" }}>
                    {historicalBills.reduce((acc, x) => acc + x.netAmount, 0).toLocaleString()}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* FOOTER BRANDING (Matching Screenshot 4) */}
      <div className="mm-billing-footer">
        <span>&copy; 2020-2026 Tanzeera Tech Pvt. Ltd. | {branchName}</span>
        <span className="mm-footer-help">
          <HelpCircle size={14} />
          Need help? 9802364201
        </span>
      </div>

      {/* SPECIMEN TUBE STICKER MODAL */}
      {showLabelModal && labelModalData && (
        <SpecimenLabelPrint
          data={labelModalData}
          onClose={() => setShowLabelModal(false)}
        />
      )}

      {/* TAX INVOICE PRINT MODAL */}
      {showInvoiceModal && createdInvoiceData && (
        <ProfessionalInvoicePrint
          invoice={createdInvoiceData}
          onClose={() => setShowInvoiceModal(false)}
        />
      )}

      {/* TODAY'S APPOINTMENTS POPUP MODAL */}
      {showAppointmentsModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.75)",
            backdropFilter: "blur(4px)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
          onClick={() => setShowAppointmentsModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: "12px",
              maxWidth: "520px",
              width: "100%",
              padding: "20px",
              boxShadow: "0 20px 40px rgba(0,0,0,0.2)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
              <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 750, display: "flex", alignItems: "center", gap: "8px" }}>
                <Calendar size={18} color="#0d9488" />
                Today&apos;s Booked Appointments
              </h3>
              <button type="button" onClick={() => setShowAppointmentsModal(false)} style={{ background: "none", border: "none", cursor: "pointer" }}>
                <X size={18} />
              </button>
            </div>

            <p style={{ fontSize: "12.5px", color: "#64748b", margin: "0 0 12px 0" }}>
              Click any patient to load directly into the MediMaster billing desk:
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "280px", overflowY: "auto" }}>
              {(todayAppointments.length > 0 ? todayAppointments : [
                { id: "apt-1", patientName: "kisan gupta", patientNumber: "ALE-001172", time: "09:00 AM", doctorName: "Dr. Barsha Thapa" },
                { id: "apt-2", patientName: "Ms. Dilmaya Baral", patientNumber: "ALE-001173", time: "10:30 AM", doctorName: "Bhupu Sainik Dental Pvt. Ltd." },
                { id: "apt-3", patientName: "Mr. Bir Bahadur Thapa", patientNumber: "ALE-001174", time: "11:15 AM", doctorName: "ALE MEDICAL HALL" },
                { id: "apt-4", patientName: "Mr. Gopal Thapa", patientNumber: "ALE-001175", time: "02:00 PM", doctorName: "Dr. Manoj Ale" },
              ]).map((apt) => (
                <div
                  key={apt.id}
                  onClick={() => handleSelectAppointment(apt)}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "10px 14px",
                    borderRadius: "8px",
                    border: "1px solid #e2e8f0",
                    background: "#f8fafc",
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.borderColor = "#0d9488")}
                  onMouseLeave={(e) => (e.currentTarget.style.borderColor = "#e2e8f0")}
                >
                  <div>
                    <strong style={{ fontSize: "13px", color: "#0f172a" }}>{apt.patientName}</strong>
                    <div style={{ fontSize: "11.5px", color: "#64748b" }}>
                      {apt.patientNumber} &bull; Dr: {apt.doctorName}
                    </div>
                  </div>
                  <span style={{ fontSize: "12px", fontWeight: 700, color: "#0d9488" }}>{apt.time}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ADD REFERRAL PARTNER POPUP MODAL */}
      {showAddReferralModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.75)",
            backdropFilter: "blur(4px)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
          onClick={() => setShowAddReferralModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: "12px",
              maxWidth: "400px",
              width: "100%",
              padding: "20px",
              boxShadow: "0 20px 40px rgba(0,0,0,0.2)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
              <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 750, display: "flex", alignItems: "center", gap: "8px" }}>
                <Building2 size={16} color="#059669" />
                Add Referral Doctor or Clinic
              </h3>
              <button type="button" onClick={() => setShowAddReferralModal(false)} style={{ background: "none", border: "none", cursor: "pointer" }}>
                <X size={18} />
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <label htmlFor="mm-new-ref-name" style={{ fontSize: "12px", fontWeight: 650, color: "#475569" }}>
                Referral Partner Name:
              </label>
              <input
                id="mm-new-ref-name"
                type="text"
                placeholder="e.g. Lumbini Zonal Hospital / Dr. Name"
                value={newReferralName}
                onChange={(e) => setNewReferralName(e.target.value)}
                style={{
                  height: "36px",
                  padding: "6px 10px",
                  border: "1px solid #cbd5e1",
                  borderRadius: "6px",
                  fontSize: "13px",
                }}
              />

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "10px" }}>
                <button
                  type="button"
                  onClick={() => setShowAddReferralModal(false)}
                  style={{
                    padding: "8px 14px",
                    border: "1px solid #cbd5e1",
                    background: "#ffffff",
                    borderRadius: "6px",
                    fontSize: "12.5px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleAddNewReferral}
                  style={{
                    padding: "8px 16px",
                    background: "#059669",
                    color: "#ffffff",
                    border: "none",
                    borderRadius: "6px",
                    fontSize: "12.5px",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Add Referral
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
