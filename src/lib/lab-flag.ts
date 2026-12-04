// Accept plain decimals and correctly grouped Western or South Asian thousands.
const numeric = String.raw`[+-]?(?:(?:\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3}|\d+)(?:\.\d+)?|\.\d+)`;
const result = new RegExp("^(" + numeric + ")$");
const interval = new RegExp(
  "^(" + numeric + ")\\s*[-–—]\\s*(" + numeric + ")$",
);
const limit = new RegExp("^(<=|>=|<|>|≤|≥)\\s*(" + numeric + ")$");
const decimal = (s: string) => Number(s.replaceAll(",", ""));

export function labFlag(
  value: string,
  reference?: string | null,
): "LOW" | "HIGH" | "NORMAL" | null {
  if (!reference || !result.test(value.trim())) return null;
  const finding = decimal(value.trim());
  const bounds = reference.trim().match(interval);
  if (bounds) {
    const low = decimal(bounds[1]),
      high = decimal(bounds[2]);
    if (low > high) return null;
    return finding < low ? "LOW" : finding > high ? "HIGH" : "NORMAL";
  }
  const threshold = reference.trim().match(limit);
  if (!threshold) return null;
  const boundary = decimal(threshold[2]);
  switch (threshold[1]) {
    case "<":
      return finding >= boundary ? "HIGH" : "NORMAL";
    case "<=":
    case "≤":
      return finding > boundary ? "HIGH" : "NORMAL";
    case ">":
      return finding <= boundary ? "LOW" : "NORMAL";
    default:
      return finding < boundary ? "LOW" : "NORMAL";
  }
}
