/**
 * Bikram Sambat (BS) to Gregorian (AD) Date Conversion Adapter
 * 
 * Calendar data is available for Bikram Sambat years 2070 BS to 2085 BS.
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

// Days in each BS month (Baisakh to Chaitra) for BS years 2070 to 2085 (the active operational range)
// The 2083 BS year boundary and Kartik 1 were checked against Nepal government
// calendar publications. The complete month-length table still needs review.
export const BS_CALENDAR_DATA: Record<number, number[]> = {
  2070: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2071: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2072: [31, 32, 31, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2073: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2074: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2075: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2076: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2077: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2078: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2079: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2080: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2081: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31], // 2081 BS (Current Year ~ 2024-2025 AD)
  2082: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2083: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30], // 2083 BS (~ 2026-2027 AD)
  2084: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2085: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
};

// Reference point: 2070-01-01 BS = 2013-04-14 AD (Gregorian)
export const BS_REFERENCE = {
  bsYear: 2070,
  bsMonth: 1,
  bsDay: 1,
  adDate: new Date(Date.UTC(2013, 3, 14)), // April 14, 2013 UTC
};

export const MIN_SUPPORTED_BS_YEAR = 2070;
export const MAX_SUPPORTED_BS_YEAR = 2085;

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
 * Returns null if outside supported range (2070 BS - 2085 BS, ~2013 AD - 2029 AD).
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
  if (diffDays < 0) return null; // Pre-2070 BS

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

  // Add days for completed years from 2070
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
