/**
 * Bikram Sambat (BS) to Gregorian (AD) Date Conversion Adapter
 * 
 * Calendar data is available for Bikram Sambat years 2000 BS to 2090 BS.
 * Verify the full month-length table against approved calendar sources before
 * using BS dates on legal or clinical documents.
 * 
 * Canonical dates remain in ISO format (YYYY-MM-DD) in Asia/Kathmandu time.
 * BS dates are for display and local scheduling convenience.
 */

export const BS_MONTH_NAMES_EN = [
  "Baisakh",
  "Jestha",
  "Ashadh",
  "Shrawan",
  "Bhadra",
  "Ashwin",
  "Kartik",
  "Mangsir",
  "Poush",
  "Magh",
  "Falgun",
  "Chaitra",
] as const;

export const BS_MONTH_NAMES_NP = [
  "वैशाख",
  "जेठ",
  "असार",
  "श्रावण",
  "भाद्र",
  "असोज",
  "कार्तिक",
  "मंसिर",
  "पुष",
  "माघ",
  "फागुन",
  "चैत",
] as const;

export const BS_DAY_NAMES_EN = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export const BS_DAY_NAMES_NP = [
  "आइतबार",
  "सोमबार",
  "मङ्गलबार",
  "बुधबार",
  "बिहिबार",
  "शुक्रबार",
  "शनिबार",
] as const;

export const NEPALI_DIGITS = ["०", "१", "२", "३", "४", "५", "६", "७", "८", "९"];

export function toNepaliDigits(input: string | number): string {
  return String(input)
    .split("")
    .map((char) => {
      const digit = Number.parseInt(char, 10);
      return !Number.isNaN(digit) && digit >= 0 && digit <= 9 ? NEPALI_DIGITS[digit] : char;
    })
    .join("");
}

import { dateConfigMap } from "nepali-date-converter";
export const BS_CALENDAR_DATA: Record<number, number[]> = Object.fromEntries(
 Object.entries(dateConfigMap).map(([year,months])=>[year,Object.values(months)])
);

// Reference point: 2000-01-01 BS = 1943-04-14 AD (Gregorian)
export const BS_REFERENCE = {
  bsYear: 2000,
  bsMonth: 1,
  bsDay: 1,
  adDate: new Date(Date.UTC(1943, 3, 14)), // April 14, 1943 UTC
};

export const MIN_SUPPORTED_BS_YEAR = 2000;
export const MAX_SUPPORTED_BS_YEAR = 2090;

export type BsDate = {
  year: number;
  month: number; // 1-12
  day: number; // 1-32
  monthNameEn: string;
  monthNameNp: string;
  dayNameEn: string;
  dayNameNp: string;
  dayOfWeek: number; // 0 (Sun) to 6 (Sat)
  formattedEn: string;
  formattedNp: string;
};

/**
 * Converts a Gregorian (AD) Date string (YYYY-MM-DD) or Date object to Bikram Sambat (BS).
 * Returns null if outside supported range (2000 BS - 2090 BS, ~1943 AD - 2034 AD).
 */
export function adToBs(dateInput: Date | string): BsDate | null {
  if (typeof dateInput === "string" && !/^\d{4}-\d{2}-\d{2}$/.test(dateInput)) return null;
  if (dateInput instanceof Date && !Number.isFinite(dateInput.getTime())) return null;
  const parts = typeof dateInput === "string"
    ? dateInput.split("-").map(Number)
    : [dateInput.getUTCFullYear(), dateInput.getUTCMonth() + 1, dateInput.getUTCDate()];

  const [year, month, day] = parts;
  const targetUtc = Date.UTC(year, month - 1, day);
  const normalized = new Date(targetUtc);
  if (!Number.isFinite(targetUtc) || normalized.getUTCFullYear() !== year || normalized.getUTCMonth() + 1 !== month || normalized.getUTCDate() !== day) return null;
  const refUtc = BS_REFERENCE.adDate.getTime();

  let diffDays = Math.round((targetUtc - refUtc) / 86400000);
  if (diffDays < 0) return null; // Before the available BS calendar

  let curYear = BS_REFERENCE.bsYear;
  let curMonth = BS_REFERENCE.bsMonth;
  let curDay = BS_REFERENCE.bsDay;

  while (diffDays > 0) {
    const monthDays = BS_CALENDAR_DATA[curYear]?.[curMonth - 1];
    if (!monthDays) return null; // Exceeded supported range

    const remainingInMonth = monthDays - curDay + 1;

    if (diffDays >= remainingInMonth) {
      diffDays -= remainingInMonth;
      curDay = 1;
      curMonth += 1;
      if (curMonth > 12) {
        curMonth = 1;
        curYear += 1;
      }
    } else {
      curDay += diffDays;
      diffDays = 0;
    }
  }

  if (curYear > MAX_SUPPORTED_BS_YEAR) return null;

  const targetDateObj = new Date(targetUtc);
  const dayOfWeek = targetDateObj.getUTCDay();

  const monthNameEn = BS_MONTH_NAMES_EN[curMonth - 1] ?? "";
  const monthNameNp = BS_MONTH_NAMES_NP[curMonth - 1] ?? "";
  const dayNameEn = BS_DAY_NAMES_EN[dayOfWeek] ?? "";
  const dayNameNp = BS_DAY_NAMES_NP[dayOfWeek] ?? "";

  const pad = (n: number) => String(n).padStart(2, "0");
  const formattedEn = `${curYear}-${pad(curMonth)}-${pad(curDay)}`;
  const formattedNp = `${toNepaliDigits(curYear)} ${monthNameNp} ${toNepaliDigits(curDay)}`;

  return {
    year: curYear,
    month: curMonth,
    day: curDay,
    monthNameEn,
    monthNameNp,
    dayNameEn,
    dayNameNp,
    dayOfWeek,
    formattedEn,
    formattedNp,
  };
}

/**
 * Converts a Bikram Sambat date to Gregorian Date (YYYY-MM-DD string).
 * Returns null if outside supported range.
 */
export function bsToAd(year: number, month: number, day: number): string | null {
  if (year < MIN_SUPPORTED_BS_YEAR || year > MAX_SUPPORTED_BS_YEAR) return null;
  if (month < 1 || month > 12) return null;

  const monthDays = BS_CALENDAR_DATA[year]?.[month - 1];
  if (!monthDays || day < 1 || day > monthDays) return null;

  let totalDays = 0;

  // Add days for completed years from 2000
  for (let y = BS_REFERENCE.bsYear; y < year; y++) {
    const yearData = BS_CALENDAR_DATA[y];
    if (!yearData) return null;
    totalDays += yearData.reduce((acc, d) => acc + d, 0);
  }

  // Add days for completed months in current year
  const currentYearData = BS_CALENDAR_DATA[year];
  if (!currentYearData) return null;
  for (let m = 1; m < month; m++) {
    totalDays += currentYearData[m - 1]!;
  }

  // Add days in current month (minus 1 because reference starts on day 1)
  totalDays += (day - BS_REFERENCE.bsDay);

  const adMillis = BS_REFERENCE.adDate.getTime() + totalDays * 86400000;
  const result = new Date(adMillis);

  const pad = (n: number) => String(n).padStart(2, "0");
  return `${result.getUTCFullYear()}-${pad(result.getUTCMonth() + 1)}-${pad(result.getUTCDate())}`;
}

/**
 * Get days count in a given BS month
 */
export function getBsMonthDays(year: number, month: number): number {
  return BS_CALENDAR_DATA[year]?.[month - 1] ?? 30;
}
