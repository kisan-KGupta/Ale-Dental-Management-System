"use client";
import {BsDate} from "@/components/bs-date";


import { useState } from "react";
import {
  Building2,
  UserCheck,
  Users,
  Plus,
  Trash2,
  CheckCircle2,
  Clock3,
  Search,
  Briefcase,
  X,
} from "lucide-react";
import type {
  DepartmentRecord,
  EmployeeRecord,
  EmploymentGroupRecord,
  EmploymentTypeRecord,
  ExpenseRecord,
  FollowUpRecord,
  PatientRecord,
  RolePermissionRecord,
} from "@/data/contracts/workspace";
import { clinicBranches, demoDoctors } from "@/data/fixtures/workspace";
import { branchName } from "./components";
import { npr } from "@/lib/workspace";
import { formatDate } from "@/lib/dates";

// -------------------------------------------------------------
// 1. ORGANIZATIONAL UNITS VIEW (PDF Page 6 & 7)
// -------------------------------------------------------------
export function OrgUnitsView({
  departments,
  branch,
  onCreateDepartment,
  onDeleteDepartment,
}: {
  departments: DepartmentRecord[];
  branch: string;
  onCreateDepartment: (input: { name: string; branch: string; code: string }) => void;
  onDeleteDepartment: (id: string) => void;
}) {
  const [tab, setTab] = useState<"departments" | "branches" | "company">("departments");
  const [search, setSearch] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [deptName, setDeptName] = useState("");
  const [deptCode, setDeptCode] = useState("");
  const [deptBranch, setDeptBranch] = useState(branch === "all" ? "B1" : branch);

  const filteredDepts = departments.filter((d) =>
    `${d.name} ${d.code} ${branchName(d.branch)}`.toLowerCase().includes(search.toLowerCase()),
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptName.trim() || !deptCode.trim()) return;
    onCreateDepartment({
      name: deptName.trim(),
      code: deptCode.trim(),
      branch: deptBranch,
    });
    setDeptName("");
    setDeptCode("");
    setShowAddModal(false);
  };

  return (
    <div className="ws-module-wrap">
      <div className="ws-module-nav">
        <button
          className={`ws-tab-btn ${tab === "departments" ? "active" : ""}`}
          onClick={() => setTab("departments")}
        >
          <Building2 size={16} /> Departments ({departments.length})
        </button>
        <button
          className={`ws-tab-btn ${tab === "branches" ? "active" : ""}`}
          onClick={() => setTab("branches")}
        >
          <Building2 size={16} /> Branches ({clinicBranches.length})
        </button>
        <button
          className={`ws-tab-btn ${tab === "company" ? "active" : ""}`}
          onClick={() => setTab("company")}
        >
          <Briefcase size={16} /> Company & Sister Orgs
        </button>
      </div>

      {tab === "departments" && (
        <section className="ws-panel">
          <div className="ws-panel-header-actions">
            <div>
              <h3>Department List</h3>
              <p className="ws-panel-subtitle">Manage clinical departments & service branches</p>
            </div>
            <button className="button button-small" onClick={() => setShowAddModal(true)}>
              <Plus size={15} /> Add New Department
            </button>
          </div>

          <div className="ws-table-toolbar">
            <div className="ws-search-input-wrap">
              <Search size={15} />
              <input
                type="text"
                placeholder="Search department name or code..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="ws-table-wrap">
            <table className="ws-table">
              <thead>
                <tr>
                  <th>Department Name</th>
                  <th>Branch</th>
                  <th>Code</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredDepts.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <strong style={{ color: "#0f2b5c" }}>{d.name}</strong>
                    </td>
                    <td>
                      <span className="ws-badge-neutral">{branchName(d.branch)}</span>
                    </td>
                    <td>
                      <span className="ws-code-pill">{d.code}</span>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <button
                        className="ws-icon-action delete"
                        title="Delete Department"
                        onClick={() => onDeleteDepartment(d.id)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
                {!filteredDepts.length && (
                  <tr>
                    <td colSpan={4} className="ws-table-empty">
                      No departments match your query.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "branches" && (
        <section className="ws-panel">
          <div className="ws-panel-header-actions">
            <div>
              <h3>Clinic Branches</h3>
              <p className="ws-panel-subtitle">Operating clinical facilities across Nepal</p>
            </div>
          </div>
          <div className="ws-table-wrap">
            <table className="ws-table">
              <thead>
                <tr>
                  <th>Branch ID</th>
                  <th>Branch Name</th>
                  <th>District / Province</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {clinicBranches.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <span className="ws-code-pill">{b.id}</span>
                    </td>
                    <td>
                      <strong>Ale Dental - {b.name}</strong>
                    </td>
                    <td>{b.district}</td>
                    <td>
                      <span className="ws-badge-active">
                        <CheckCircle2 size={12} /> Operational
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "company" && (
        <section className="ws-panel">
          <div className="ws-panel-header-actions">
            <div>
              <h3>Company & Sister Organizations</h3>
              <p className="ws-panel-subtitle">Ale Dental Network corporate profile & affiliated entities</p>
            </div>
          </div>
          <div className="ws-detail-card" style={{ padding: "20px" }}>
            <h4 style={{ color: "#0f2b5c", marginBottom: "8px" }}>The Ale Dental Clinic Pvt. Ltd.</h4>
            <p style={{ color: "#475569", fontSize: "13px", lineHeight: "1.6" }}>
              Registered with Nepal Government Ministry of Health & Population. Providing unified oral health,
              specialist orthodontics, surgical care, and digital diagnostic reporting across Western Nepal.
            </p>
            <div style={{ marginTop: "16px", display: "flex", gap: "20px", fontSize: "12px", color: "#64748b" }}>
              <span>Head Office: Milanchowk, Butwal</span>
              <span>Reg No: 184920/078/079</span>
              <span>PAN: 609823145</span>
            </div>
          </div>
        </section>
      )}

      {showAddModal && (
        <div className="modal-backdrop" onClick={() => setShowAddModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Add New Department</h3>
              <button className="modal-close" onClick={() => setShowAddModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleAdd} className="modal-form">
              <label>
                Department Name
                <input
                  type="text"
                  required
                  placeholder="e.g. Oral Surgery, Orthodontics"
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                />
              </label>
              <label>
                Department Code
                <input
                  type="text"
                  required
                  placeholder="e.g. C111, ORTH-01"
                  value={deptCode}
                  onChange={(e) => setDeptCode(e.target.value)}
                />
              </label>
              <label>
                Branch
                <select value={deptBranch} onChange={(e) => setDeptBranch(e.target.value)}>
                  {clinicBranches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="modal-actions">
                <button type="button" className="button button-outline" onClick={() => setShowAddModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="button">
                  Save Department
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// -------------------------------------------------------------
// 2. SYSTEM & SECURITY / PERMISSIONS VIEW (PDF Page 7)
// -------------------------------------------------------------
export function SystemSecurityView({
  permissions,
  onTogglePermission,
}: {
  permissions: RolePermissionRecord[];
  onTogglePermission: (id: string, field: "canView" | "canAdd" | "canUpdate" | "canRemove") => void;
}) {
  const [selectedRole, setSelectedRole] = useState("Doctor");
  const roles = ["Doctor", "Admin", "GeneralStaff", "Normal", "AdministrationStaff", "Nurse"];

  const rolePermissions = permissions.filter((p) => p.role.toLowerCase() === selectedRole.toLowerCase());

  return (
    <div className="ws-module-wrap">
      <section className="ws-panel">
        <div className="ws-panel-header-actions">
          <div>
            <h3>System Roles</h3>
            <p className="ws-panel-subtitle">Configured operational access levels in Ale Dental</p>
          </div>
        </div>
        <div className="ws-table-wrap">
          <table className="ws-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Normalized Name</th>
                <th>Access Scope</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {roles.map((r) => (
                <tr key={r}>
                  <td>
                    <strong style={{ color: "#0f2b5c" }}>{r}</strong>
                  </td>
                  <td>
                    <span className="ws-code-pill">{r.toUpperCase()}</span>
                  </td>
                  <td>
                    {r === "Admin"
                      ? "System-wide Administrator"
                      : r === "Doctor"
                        ? "Clinical Consultations & Prescriptions"
                        : "Branch Support Staff"}
                  </td>
                  <td>
                    <span className="ws-badge-active">
                      <CheckCircle2 size={12} /> Active
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="ws-panel" style={{ marginTop: "24px" }}>
        <div className="ws-panel-header-actions">
          <div>
            <h3>Assign Permissions to {selectedRole}</h3>
            <p className="ws-panel-subtitle">Fine-grained CRUD access permissions per functional module</p>
          </div>
          <div className="ws-filter-group">
            <span style={{ fontSize: "12px", color: "#64748b" }}>Select Role:</span>
            <select
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
              className="ws-select-small"
            >
              {roles.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="ws-table-wrap">
          <table className="ws-table ws-permission-table">
            <thead>
              <tr>
                <th>Super Data Module</th>
                <th style={{ textAlign: "center" }}>View (Index)</th>
                <th style={{ textAlign: "center" }}>Add (Create)</th>
                <th style={{ textAlign: "center" }}>Update (Edit)</th>
                <th style={{ textAlign: "center" }}>Remove (Delete)</th>
              </tr>
            </thead>
            <tbody>
              {rolePermissions.map((perm) => (
                <tr key={perm.id}>
                  <td>
                    <strong>{perm.module}</strong>
                  </td>
                  <td style={{ textAlign: "center" }}>
                    <input
                      type="checkbox"
                      checked={perm.canView}
                      onChange={() => onTogglePermission(perm.id, "canView")}
                      className="ws-checkbox"
                    />
                  </td>
                  <td style={{ textAlign: "center" }}>
                    <input
                      type="checkbox"
                      checked={perm.canAdd}
                      onChange={() => onTogglePermission(perm.id, "canAdd")}
                      className="ws-checkbox"
                    />
                  </td>
                  <td style={{ textAlign: "center" }}>
                    <input
                      type="checkbox"
                      checked={perm.canUpdate}
                      onChange={() => onTogglePermission(perm.id, "canUpdate")}
                      className="ws-checkbox"
                    />
                  </td>
                  <td style={{ textAlign: "center" }}>
                    <input
                      type="checkbox"
                      checked={perm.canRemove}
                      onChange={() => onTogglePermission(perm.id, "canRemove")}
                      className="ws-checkbox"
                    />
                  </td>
                </tr>
              ))}
              {!rolePermissions.length && (
                <tr>
                  <td colSpan={5} className="ws-table-empty">
                    Standard role permissions inherited from system policy.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

// -------------------------------------------------------------
// 3. USER MANAGEMENT VIEW (PDF Page 7 & 8)
// -------------------------------------------------------------
export function UserManagementView({
  employees,
  employmentGroups,
  employmentTypes,
  branch,
  onCreateEmployee,
  onCreateGroup,
  onCreateType,
}: {
  employees: EmployeeRecord[];
  employmentGroups: EmploymentGroupRecord[];
  employmentTypes: EmploymentTypeRecord[];
  branch: string;
  onCreateEmployee: (input: Omit<EmployeeRecord, "id">) => void;
  onCreateGroup: (input: { name: string; code: string }) => void;
  onCreateType: (input: { name: string; code: string }) => void;
}) {
  const [tab, setTab] = useState<"employees" | "groups" | "types">("employees");
  const [search, setSearch] = useState("");
  const [showAddEmp, setShowAddEmp] = useState(false);
  const [showAddGroup, setShowAddGroup] = useState(false);
  const [showAddType, setShowAddType] = useState(false);

  // Employee Form state
  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [designation, setDesignation] = useState("");
  const [empBranch, setEmpBranch] = useState(branch === "all" ? "B1" : branch);
  const [empRole, setEmpRole] = useState("Doctor");
  const [nmcNo, setNmcNo] = useState("");

  // Group Form state
  const [groupName, setGroupName] = useState("");
  const [groupCode, setGroupCode] = useState("");

  // Type Form state
  const [typeName, setTypeName] = useState("");
  const [typeCode, setTypeCode] = useState("");

  const filteredEmployees = employees.filter((e) =>
    `${e.firstName} ${e.lastName} ${e.designation} ${e.phone} ${e.email}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );

  const handleAddEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim() || !phone.trim()) return;
    onCreateEmployee({
      firstName: firstName.trim(),
      middleName: middleName.trim() || undefined,
      lastName: lastName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      designation: designation.trim() || "Clinical Staff",
      branch: empBranch,
      role: empRole,
      nmcNo: nmcNo.trim() || undefined,
    });
    setFirstName("");
    setMiddleName("");
    setLastName("");
    setEmail("");
    setPhone("");
    setDesignation("");
    setNmcNo("");
    setShowAddEmp(false);
  };

  const handleAddGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim() || !groupCode.trim()) return;
    onCreateGroup({ name: groupName.trim(), code: groupCode.trim() });
    setGroupName("");
    setGroupCode("");
    setShowAddGroup(false);
  };

  const handleAddType = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typeName.trim() || !typeCode.trim()) return;
    onCreateType({ name: typeName.trim(), code: typeCode.trim() });
    setTypeName("");
    setTypeCode("");
    setShowAddType(false);
  };

  return (
    <div className="ws-module-wrap">
      <div className="ws-module-nav">
        <button
          className={`ws-tab-btn ${tab === "employees" ? "active" : ""}`}
          onClick={() => setTab("employees")}
        >
          <Users size={16} /> Employees & Doctors ({employees.length})
        </button>
        <button
          className={`ws-tab-btn ${tab === "groups" ? "active" : ""}`}
          onClick={() => setTab("groups")}
        >
          <UserCheck size={16} /> Employment Groups ({employmentGroups.length})
        </button>
        <button
          className={`ws-tab-btn ${tab === "types" ? "active" : ""}`}
          onClick={() => setTab("types")}
        >
          <Briefcase size={16} /> Employment Types ({employmentTypes.length})
        </button>
      </div>

      {tab === "employees" && (
        <section className="ws-panel">
          <div className="ws-panel-header-actions">
            <div>
              <h3>Staff Directory & Doctors</h3>
              <p className="ws-panel-subtitle">Medical doctors, surgeons, nurses & administrative staff</p>
            </div>
            <button className="button button-small" onClick={() => setShowAddEmp(true)}>
              <Plus size={15} /> Add New Employee
            </button>
          </div>

          <div className="ws-table-toolbar">
            <div className="ws-search-input-wrap">
              <Search size={15} />
              <input
                type="text"
                placeholder="Search staff by name, phone, or designation..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="ws-table-wrap">
            <table className="ws-table">
              <thead>
                <tr>
                  <th>Employee Name</th>
                  <th>Designation / Role</th>
                  <th>Contact Info</th>
                  <th>Branch Assigned</th>
                  <th>NMC Reg No.</th>
                </tr>
              </thead>
              <tbody>
                {filteredEmployees.map((emp) => (
                  <tr key={emp.id}>
                    <td>
                      <div className="ws-person-info">
                        <strong>
                          {emp.firstName} {emp.middleName ? `${emp.middleName} ` : ""}
                          {emp.lastName}
                        </strong>
                        <span className="ws-person-sub">{emp.email}</span>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                        <span className="ws-badge-neutral">{emp.designation}</span>
                      </div>
                    </td>
                    <td>
                      <span>{emp.phone}</span>
                    </td>
                    <td>
                      <span className="ws-code-pill">{branchName(emp.branch)}</span>
                    </td>
                    <td>
                      {emp.nmcNo ? (
                        <span className="ws-badge-active" title="Nepal Medical Council Registered">
                          <CheckCircle2 size={12} /> NMC {emp.nmcNo}
                        </span>
                      ) : (
                        <span style={{ color: "#94a3b8", fontSize: "12px" }}>—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "groups" && (
        <section className="ws-panel">
          <div className="ws-panel-header-actions">
            <div>
              <h3>Employment Groups</h3>
              <p className="ws-panel-subtitle">Job categories defined in the clinic HR manual</p>
            </div>
            <button className="button button-small" onClick={() => setShowAddGroup(true)}>
              <Plus size={15} /> Add New Group
            </button>
          </div>
          <div className="ws-table-wrap">
            <table className="ws-table">
              <thead>
                <tr>
                  <th>Group Name</th>
                  <th>Code</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {employmentGroups.map((g) => (
                  <tr key={g.id}>
                    <td>
                      <strong style={{ color: "#0f2b5c" }}>{g.name}</strong>
                    </td>
                    <td>
                      <span className="ws-code-pill">{g.code}</span>
                    </td>
                    <td>
                      <span className="ws-badge-active">
                        <CheckCircle2 size={12} /> Active
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "types" && (
        <section className="ws-panel">
          <div className="ws-panel-header-actions">
            <div>
              <h3>Employment Types</h3>
              <p className="ws-panel-subtitle">Contractual relationship types for Ale Dental staff</p>
            </div>
            <button className="button button-small" onClick={() => setShowAddType(true)}>
              <Plus size={15} /> Add New Type
            </button>
          </div>
          <div className="ws-table-wrap">
            <table className="ws-table">
              <thead>
                <tr>
                  <th>Type Name</th>
                  <th>Code</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {employmentTypes.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <strong style={{ color: "#0f2b5c" }}>{t.name}</strong>
                    </td>
                    <td>
                      <span className="ws-code-pill">{t.code}</span>
                    </td>
                    <td>
                      <span className="ws-badge-active">
                        <CheckCircle2 size={12} /> Active
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Add Employee Modal (PDF Page 8) */}
      {showAddEmp && (
        <div className="modal-backdrop" onClick={() => setShowAddEmp(false)}>
          <div className="modal-content modal-large" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Add New Employee / Doctor</h3>
              <button className="modal-close" onClick={() => setShowAddEmp(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleAddEmployee} className="modal-form">
              <div className="form-grid-3">
                <label>
                  First Name *
                  <input
                    type="text"
                    required
                    placeholder="First name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                  />
                </label>
                <label>
                  Middle Name
                  <input
                    type="text"
                    placeholder="Middle name"
                    value={middleName}
                    onChange={(e) => setMiddleName(e.target.value)}
                  />
                </label>
                <label>
                  Last Name *
                  <input
                    type="text"
                    required
                    placeholder="Last name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                  />
                </label>
              </div>

              <div className="form-grid-2">
                <label>
                  Email Address *
                  <input
                    type="email"
                    required
                    placeholder="staff@aledental.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
                <label>
                  Phone Number *
                  <input
                    type="tel"
                    required
                    placeholder="98XXXXXXXX"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </label>
              </div>

              <div className="form-grid-3">
                <label>
                  Designation *
                  <input
                    type="text"
                    required
                    placeholder="e.g. Senior Consultant Orthodontist"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                  />
                </label>
                <label>
                  Role *
                  <select value={empRole} onChange={(e) => setEmpRole(e.target.value)}>
                    <option value="Doctor">Doctor</option>
                    <option value="Admin">Admin</option>
                    <option value="Nurse">Nurse</option>
                    <option value="Receptionist">Receptionist</option>
                    <option value="Cashier">Cashier</option>
                    <option value="GeneralStaff">General Staff</option>
                  </select>
                </label>
                <label>
                  Assign Branch
                  <select value={empBranch} onChange={(e) => setEmpBranch(e.target.value)}>
                    {clinicBranches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label>
                NMC Registration Number (For Doctors)
                <input
                  type="text"
                  placeholder="e.g. 66555532"
                  value={nmcNo}
                  onChange={(e) => setNmcNo(e.target.value)}
                />
              </label>

              <div className="modal-actions">
                <button type="button" className="button button-outline" onClick={() => setShowAddEmp(false)}>
                  Cancel
                </button>
                <button type="submit" className="button">
                  Save Employee
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Group Modal */}
      {showAddGroup && (
        <div className="modal-backdrop" onClick={() => setShowAddGroup(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Add Employment Group</h3>
              <button className="modal-close" onClick={() => setShowAddGroup(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleAddGroup} className="modal-form">
              <label>
                Group Name
                <input
                  type="text"
                  required
                  placeholder="e.g. Doctor, Nurse, Accountant"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                />
              </label>
              <label>
                Group Code
                <input
                  type="text"
                  required
                  placeholder="e.g. DR1111, 003"
                  value={groupCode}
                  onChange={(e) => setGroupCode(e.target.value)}
                />
              </label>
              <div className="modal-actions">
                <button type="button" className="button button-outline" onClick={() => setShowAddGroup(false)}>
                  Cancel
                </button>
                <button type="submit" className="button">
                  Save Group
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Type Modal */}
      {showAddType && (
        <div className="modal-backdrop" onClick={() => setShowAddType(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Add Employment Type</h3>
              <button className="modal-close" onClick={() => setShowAddType(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleAddType} className="modal-form">
              <label>
                Type Name
                <input
                  type="text"
                  required
                  placeholder="e.g. Full Time, Part Time"
                  value={typeName}
                  onChange={(e) => setTypeName(e.target.value)}
                />
              </label>
              <label>
                Type Code
                <input
                  type="text"
                  required
                  placeholder="e.g. FT8, PT2"
                  value={typeCode}
                  onChange={(e) => setTypeCode(e.target.value)}
                />
              </label>
              <div className="modal-actions">
                <button type="button" className="button button-outline" onClick={() => setShowAddType(false)}>
                  Cancel
                </button>
                <button type="submit" className="button">
                  Save Type
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// -------------------------------------------------------------
// 4. PATIENTS FOLLOWUP VIEW (PDF Page 9)
// -------------------------------------------------------------
export function FollowUpsView({
  followUps,
  branch,
  onCompleteFollowUp,
  onCreateFollowUp,
  patients,
}: {
  followUps: FollowUpRecord[];
  branch: string;
  onCompleteFollowUp: (id: string) => void;
  onCreateFollowUp: (input: Omit<FollowUpRecord, "id">) => void;
  patients: PatientRecord[];
}) {
  const [search, setSearch] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [patientId, setPatientId] = useState(patients[0]?.id || "");
  const [doctor, setDoctor] = useState(demoDoctors[0]?.name || "Dr. Saandeep Aaryal");
  const [date, setDate] = useState("2026-10-05");
  const [notes, setNotes] = useState("");

  const filtered = followUps.filter((f) =>
    `${f.patientName} ${f.patientPhone} ${f.regNumber} ${f.followUpDoctor}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const p = patients.find((item) => item.id === patientId);
    if (!p) return;
    onCreateFollowUp({
      patientId: p.id,
      patientName: p.name,
      patientPhone: p.phone,
      regNumber: `AD${p.id.replace("ALE-", "")}JL3`,
      followUpDoctor: doctor,
      branch: branch === "all" ? "B1" : branch,
      date,
      status: "Scheduled",
      notes,
    });
    setShowAddModal(false);
    setNotes("");
  };

  return (
    <div className="ws-module-wrap">
      <section className="ws-panel">
        <div className="ws-panel-header-actions">
          <div>
            <h3>Patients FollowUp Registration</h3>
            <p className="ws-panel-subtitle">Review scheduled follow-up visits, healing checks & post-treatment reviews</p>
          </div>
          <button className="button button-small" onClick={() => setShowAddModal(true)}>
            <Plus size={15} /> Add New FollowUp
          </button>
        </div>

        <div className="ws-table-toolbar">
          <div className="ws-search-input-wrap">
            <Search size={15} />
            <input
              type="text"
              placeholder="Search by patient name, phone, or registration number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="ws-table-wrap">
          <table className="ws-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Phone Number</th>
                <th>Registration Number</th>
                <th>Follow Up Doctor</th>
                <th>Date (AD / BS)</th>
                <th>Status</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((f) => (
                <tr key={f.id}>
                  <td>
                    <strong>{f.patientName}</strong>
                    {f.notes && <div className="ws-person-sub">{f.notes}</div>}
                  </td>
                  <td>{f.patientPhone}</td>
                  <td>
                    <span className="ws-code-pill">{f.regNumber}</span>
                  </td>
                  <td>
                    <span className="ws-badge-neutral">{f.followUpDoctor}</span>
                  </td>
                  <td>
                    <span>{formatDate(f.date)}</span>
                    {f.bsDate && <span style={{ display: "block", fontSize: "11px", color: "#64748b" }}>BS: {f.bsDate}</span>}
                  </td>
                  <td>
                    {f.status === "Completed" ? (
                      <span className="ws-badge-active">
                        <CheckCircle2 size={12} /> Completed
                      </span>
                    ) : (
                      <span className="ws-badge-pending">
                        <Clock3 size={12} /> Scheduled
                      </span>
                    )}
                  </td>
                  <td style={{ textAlign: "right" }}>
                    {f.status !== "Completed" && (
                      <button
                        className="button button-small button-outline"
                        style={{ padding: "4px 8px", fontSize: "12px" }}
                        onClick={() => onCompleteFollowUp(f.id)}
                      >
                        Mark Completed
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {!filtered.length && (
                <tr>
                  <td colSpan={7} className="ws-table-empty">
                    No follow-up visits found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {showAddModal && (
        <div className="modal-backdrop" onClick={() => setShowAddModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Schedule Patient Follow-up</h3>
              <button className="modal-close" onClick={() => setShowAddModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleAdd} className="modal-form">
              <label>
                Patient
                <select value={patientId} onChange={(e) => setPatientId(e.target.value)}>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.id} - {p.phone})
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Follow-Up Doctor
                <select value={doctor} onChange={(e) => setDoctor(e.target.value)}>
                  {demoDoctors.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name} ({d.specialty})
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Follow-Up Date
                <BsDate type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
              </label>
              <label>
                Purpose / Clinical Notes
                <textarea
                  rows={3}
                  placeholder="e.g. Suture removal, orthodontic wire review, RCT healing check"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </label>
              <div className="modal-actions">
                <button type="button" className="button button-outline" onClick={() => setShowAddModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="button">
                  Save Follow-up
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// -------------------------------------------------------------
// 5. PRESCRIPTIONS VIEW (PDF Page 10)
// -------------------------------------------------------------
export { PrescriptionsView } from "./prescriptions";

// -------------------------------------------------------------
// 6. PATIENTS SERVICES BILLING VIEW (PDF Page 10)
// -------------------------------------------------------------
export { PatientsServicesBillingView, ServicesMgmtView } from "./billing";

export function ExpensesView({
  expenses,
  branch,
  onCreateExpense,
}: {
  expenses: ExpenseRecord[];
  branch: string;
  onCreateExpense: (input: Omit<ExpenseRecord, "id">) => void;
}) {
  const [search, setSearch] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [category, setCategory] = useState("Dental Supplies");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState<number>(5000);
  const [expBranch, setExpBranch] = useState(branch === "all" ? "B1" : branch);
  const [paidBy, setPaidBy] = useState("Clinical Cashier");

  const filtered = expenses.filter((exp) =>
    `${exp.category} ${exp.description} ${exp.paidBy}`.toLowerCase().includes(search.toLowerCase()),
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim() || amount <= 0) return;
    onCreateExpense({
      category,
      description: description.trim(),
      amount: Math.round(amount * 100),
      branch: expBranch,
      date: new Date().toISOString().slice(0, 10),
      paidBy: paidBy.trim(),
    });
    setDescription("");
    setShowAddModal(false);
  };

  const totalExpense = filtered.reduce((sum, e) => sum + e.amount, 0);

  return (
    <div className="ws-module-wrap">
      <section className="ws-panel">
        <div className="ws-panel-header-actions">
          <div>
            <h3>Clinic Expense Management</h3>
            <p className="ws-panel-subtitle">Consumables, lab work, sterilization & operational clinic outlays</p>
          </div>
          <button className="button button-small" onClick={() => setShowAddModal(true)}>
            <Plus size={15} /> Add Expense
          </button>
        </div>

        <div className="ws-table-toolbar">
          <div className="ws-search-input-wrap">
            <Search size={15} />
            <input
              type="text"
              placeholder="Search expenses by category, vendor, description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div style={{ marginLeft: "auto", fontSize: "14px", color: "#475569" }}>
            Total Filtered: <strong style={{ color: "#e06222" }}>{npr(totalExpense)}</strong>
          </div>
        </div>

        <div className="ws-table-wrap">
          <table className="ws-table">
            <thead>
              <tr>
                <th>Category</th>
                <th>Description</th>
                <th>Branch</th>
                <th>Date</th>
                <th>Disbursed By</th>
                <th style={{ textAlign: "right" }}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((exp) => (
                <tr key={exp.id}>
                  <td>
                    <span className="ws-badge-neutral">{exp.category}</span>
                  </td>
                  <td>
                    <strong>{exp.description}</strong>
                  </td>
                  <td>
                    <span className="ws-code-pill">{branchName(exp.branch)}</span>
                  </td>
                  <td>{formatDate(exp.date)}</td>
                  <td>{exp.paidBy}</td>
                  <td style={{ textAlign: "right", fontWeight: "600", color: "#dc2626" }}>
                    {npr(exp.amount)}
                  </td>
                </tr>
              ))}
              {!filtered.length && (
                <tr>
                  <td colSpan={6} className="ws-table-empty">
                    No expense records recorded.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {showAddModal && (
        <div className="modal-backdrop" onClick={() => setShowAddModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Record Expense</h3>
              <button className="modal-close" onClick={() => setShowAddModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleAdd} className="modal-form">
              <label>
                Category
                <select value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="Dental Supplies">Dental Supplies & Consumables</option>
                  <option value="Lab Services">Dental Lab & Prosthetics</option>
                  <option value="Clinic Maintenance">Maintenance & Calibration</option>
                  <option value="Utilities">Utilities & Rent</option>
                  <option value="Staff Welfare">Staff Welfare</option>
                </select>
              </label>
              <label>
                Description / Memo
                <input
                  type="text"
                  required
                  placeholder="e.g. Impression alginate, Zirconia batch, RO filters"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </label>
              <div className="form-grid-2">
                <label>
                  Amount (NPR)
                  <input
                    type="number"
                    required
                    min={1}
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                  />
                </label>
                <label>
                  Branch
                  <select value={expBranch} onChange={(e) => setExpBranch(e.target.value)}>
                    {clinicBranches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label>
                Disbursed By
                <input
                  type="text"
                  required
                  value={paidBy}
                  onChange={(e) => setPaidBy(e.target.value)}
                />
              </label>
              <div className="modal-actions">
                <button type="button" className="button button-outline" onClick={() => setShowAddModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="button">
                  Record Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
