"use client";
import { useRef, useState, type ComponentProps, type ChangeEvent } from "react";
import {
  adToBs,
  bsToAd,
  getBsMonthDays,
  BS_MONTH_NAMES_NP,
  MIN_SUPPORTED_BS_YEAR,
  MAX_SUPPORTED_BS_YEAR,
  toNepaliDigits,
} from "@/lib/bikram-sambat";
import { nepalToday, formatDate } from "@/lib/dates";

export function BsDate({
  value,
  defaultValue,
  name,
  id,
  disabled,
  required,
  min,
  max,
  onChange,
  className,
  ...props
}: ComponentProps<"input">) {
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [local, setLocal] = useState(String(defaultValue ?? ""));
  const iso = String(value ?? local);
  const [gregorian, setGregorian] = useState(false);
  const [month, setMonth] = useState(1);
  const [year, setYear] = useState(MIN_SUPPORTED_BS_YEAR);
  function open() {
    const date = adToBs(iso) || adToBs(nepalToday())!;
    setYear(date.year);
    setMonth(date.month);
    dialog.current?.showModal();
  }
  function pick(day: string) {
    dialog.current?.close();
    setLocal(day);
    const input = field.current!;
    input.value = day;
    onChange?.({
      target: input,
      currentTarget: input,
    } as ChangeEvent<HTMLInputElement>);
  }
  const allowed = (day: string) =>
    (!min || day >= String(min)) && (!max || day <= String(max));
  if (gregorian || (iso && !adToBs(iso)))
    return (
      <span className="bs-fallback">
        <input
          {...props}
          id={id}
          type="date"
          name={name}
          value={iso}
          required={required}
          min={min}
          max={max}
          disabled={disabled}
          onChange={(e) => {
            setLocal(e.target.value);
            onChange?.(e);
          }}
        />
        <button
          type="button"
          disabled={!!iso && !adToBs(iso)}
          onClick={() => setGregorian(false)}
        >
          BS
        </button>
      </span>
    );
  return (
    <span className="bs-picker">
      <input
        ref={field}
        type="date"
        tabIndex={-1}
        id={id}
        aria-label={props["aria-label"]}
        onClick={(e) => {
          e.preventDefault();
          open();
        }}
        aria-invalid={props["aria-invalid"]}
        name={name}
        value={iso}
        disabled={disabled}
        required={required}
        min={min}
        max={max}
        onChange={(e) => {
          setLocal(e.target.value);
          onChange?.(e);
        }}
        onInvalid={(e) => {
          e.preventDefault();
          open();
        }}
      />
      <button
        type="button"
        className={className}
        disabled={disabled}
        onClick={open}
        aria-haspopup="dialog"
        aria-label={
          props["aria-label"] ?? (iso ? formatDate(iso) : "Choose Nepali date")
        }
        aria-describedby={props["aria-describedby"]}
      >
        {iso ? formatDate(iso) : "मिति छान्नुहोस्"} · BS
      </button>
      <dialog
        ref={dialog}
        aria-label="Bikram Sambat"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <select
            aria-label="BS year"
            value={year}
            onChange={(e) => setYear(+e.target.value)}
          >
            {Array.from(
              { length: MAX_SUPPORTED_BS_YEAR - MIN_SUPPORTED_BS_YEAR + 1 },
              (_, i) => MIN_SUPPORTED_BS_YEAR + i,
            ).map((y) => (
              <option key={y} value={y}>
                {toNepaliDigits(y)}
              </option>
            ))}
          </select>
          <select
            aria-label="BS month"
            value={month}
            onChange={(e) => setMonth(+e.target.value)}
          >
            {BS_MONTH_NAMES_NP.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
          <button
            type="button"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            ×
          </button>
        </div>
        <div className="bs-days">
          {["आ", "सो", "मं", "बु", "बि", "शु", "श"].map((d) => (
            <b key={d}>{d}</b>
          ))}
          {Array.from({ length: getBsMonthDays(year, month) }, (_, i) => {
            const day = bsToAd(year, month, i + 1)!;
            return (
              <button
                type="button"
                style={
                  i === 0
                    ? { gridColumnStart: new Date(day).getUTCDay() + 1 }
                    : undefined
                }
                disabled={!allowed(day)}
                key={day}
                aria-pressed={day === iso}
                onClick={() => pick(day)}
              >
                {toNepaliDigits(i + 1)}
              </button>
            );
          })}
        </div>
        <div>
          <button type="button" onClick={() => setGregorian(true)}>
            AD
          </button>
          <button
            type="button"
            disabled={!allowed(nepalToday())}
            onClick={() => pick(nepalToday())}
          >
            आज · Today
          </button>
          {!required && (
            <button type="button" onClick={() => pick("")}>
              Clear
            </button>
          )}
        </div>
      </dialog>
    </span>
  );
}
