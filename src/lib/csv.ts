export function csvCell(value: unknown): string {
  let text = String(value ?? "");
  if (typeof value === "string" && /^(?:[\t\r\n]|\s*[=+@\-＝＋＠－])/.test(text)) {
    text = "'" + text;
  }
  return '"' + text.replaceAll('"', '""') + '"';
}
