export const TOOTH_REGIONS = ["Full Mouth", "Upper Arch", "Lower Arch", "Upper Right Quadrant", "Upper Left Quadrant", "Lower Right Quadrant", "Lower Left Quadrant"] as const;
export type ToothNumbering = "FDI" | "Universal";

export function validToothNumber(system: ToothNumbering, raw: string): boolean {
  const value = raw.trim().toUpperCase();
  if (system === "Universal") return /^(?:[1-9]|[12]\d|3[0-2]|[A-T])$/.test(value);
  return /^(?:[1-4][1-8]|[5-8][1-5])$/.test(value);
}

export function validateToothScope(raw: string): string | null {
  const value = raw.trim();
  if (!value || TOOTH_REGIONS.some((region) => region === value)) return null;
  const match = /^(FDI|Universal) ([A-T]|\d{1,2})$/.exec(value);
  if (!match || !validToothNumber(match[1] as ToothNumbering, match[2])) return "Choose a mouth area or enter a valid FDI or Universal tooth number.";
  return null;
}

export function invoiceProcedureDescription(name: string, scope?: string): string {
  return scope ? `${name} [Area: ${scope}]` : name;
}

export function scopeFromInvoiceDescription(description: string): string | null {
  return / \[Area: ([^\]]+)\]$/.exec(description)?.[1] ?? null;
}
