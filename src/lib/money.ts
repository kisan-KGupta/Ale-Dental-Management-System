// NPR input is parsed as decimal text to avoid floating-point rounding.
export const MAX_PAISA = 99_999_999_999;
export function isPaisa(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0 && value <= MAX_PAISA;
}
export function parseNpr(value: string): number | null {
  const text = value.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const [whole, fraction = ""] = text.split(".");
  const paisa = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return isPaisa(paisa) ? paisa : null;
}
export function validDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}
export const paymentMethods = [
  "Cash",
  "Fonepay",
  "Bank transfer",
  "Card",
] as const;
