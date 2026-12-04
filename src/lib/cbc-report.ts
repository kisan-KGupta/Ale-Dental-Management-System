export const cbcNames = ["CBC", "Complete Blood Count", "Complete Blood Count (CBC)", "CBC (Complete Blood Count)"];

export const cbcMembers: { name: string; subheading?: string }[] = [
  { name: "Total Leukocytes Count" },
  ...["Neutrophils", "Lymphocytes", "Monocytes", "Eosinophils", "Basophils"]
    .map(name => ({ name, subheading: "Differential Leukocytes Count" })),
  { name: "Haemoglobin" }, { name: "Total RBC Count" }, { name: "Packed Cell Volume/Haematocrit" },
  ...["Mean Cell Volume", "Mean Cell Haemoglobin", "Mean Cell Haemoglobin Concentration"]
    .map(name => ({ name, subheading: "RBC Indices" })),
  { name: "Platelets Count" },
];

export function isCbcName(name: string) {
  return cbcNames.some(alias => alias.toLowerCase() === name.trim().toLowerCase());
}

type ReportItem = { id: string; testName: string; panelHeading: string | null; subheading: string | null;
  department: string; unit: string | null; referenceRange: string | null; method: string | null;
  latestResult: { value: string; flag: string | null; unit: string | null; referenceRange: string | null; method: string | null } | null };

export function cbcReportRows(items: ReportItem[]): ReportItem[] {
  const legacy = items.find(item => isCbcName(item.testName));
  if (!legacy) return items;

  // Keep an unassigned historical value with the original entry. Only a named
  // finding can supply a patient's result for an individual component.
  const components = items.filter(item => item.department === legacy.department &&
    (!item.panelHeading || isCbcName(item.panelHeading)) &&
    cbcMembers.some(member => member.name.toLowerCase() === item.testName.toLowerCase()));
  const used = new Set<string>();
  const rows = cbcMembers.map(member => {
    const recorded = components.find(item => item.testName.toLowerCase() === member.name.toLowerCase());
    if (recorded) used.add(recorded.id);
    const source = recorded ?? { id: legacy.id + "-" + member.name, department: legacy.department,
      unit: null, referenceRange: null, method: null, latestResult: null };
    return { ...source, testName: member.name, panelHeading: "CBC", subheading: member.subheading ?? null };
  });
  return items.flatMap(item => {
    if (used.has(item.id)) return [];
    if (!isCbcName(item.testName)) return [item];
    const original = { ...item, testName: "Original CBC entry (component unspecified)", panelHeading: "CBC", subheading: null };
    return item.id === legacy.id ? [...rows, original] : [original];
  });
}
