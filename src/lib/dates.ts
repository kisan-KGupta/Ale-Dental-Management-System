import { adToBs } from "./bikram-sambat";
export function nepalToday(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kathmandu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const value = (type: string) =>
    parts.find((part) => part.type === type)?.value;
  return `${value("year")}-${value("month")}-${value("day")}`;
}

export function formatDate(date: string): string {
  return adToBs(date)?.formattedNp ?? date;
}

export function formatNepalStamp(stamp: string, includeTime = true) {
  const d = new Date(stamp);
  return (
    formatDate(nepalToday(d)) +
    (includeTime
      ? " · " +
        d.toLocaleTimeString("en-NP", {
          timeZone: "Asia/Kathmandu",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "")
  );
}
