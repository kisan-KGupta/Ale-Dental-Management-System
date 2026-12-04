"use client";
import { useState } from "react";

export function ProfilePdf({
  title,
  fields,
}: {
  title: string;
  fields: [string, string | number | null | undefined][];
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function download() {
    setBusy(true);
    setError("");
    try {
      const { jsPDF } = await import("jspdf");
      const pdf = new jsPDF({ compress: true });
      const canvas = document.createElement("canvas");
      canvas.width = 1240;
      canvas.height = 1754;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw Error("PDF rendering is unavailable.");
      const context = ctx;
      let y = 0;
      function page() {
        context.fillStyle = "white";
        context.fillRect(0, 0, 1240, 1754);
        context.fillStyle = "#152952";
        context.font = "bold 38px sans-serif";
        context.fillText(title, 72, 103, 1090);
        context.fillStyle = "#ed801d";
        context.fillRect(72, 130, 1090, 4);
        context.fillStyle = "#172c4f";
        context.font = "27px sans-serif";
        y = 205;
      }
      function line(value: string) {
        if (y > 1650) {
          pdf.addImage(canvas, "PNG", 0, 0, 210, 297);
          pdf.addPage();
          page();
        }
        context.fillText(value, 72, y);
        y += 44;
      }
      page();
      for (const [label, value] of fields) {
        if (value == null || value === "") continue;
        for (const paragraph of String(label + ": " + value).split(/\r?\n/)) {
          let current = "";
          for (const word of paragraph.split(/\s+/)) {
            if (
              current &&
              context.measureText(current + " " + word).width > 1090
            ) {
              line(current);
              current = "";
            }
            current += (current ? " " : "") + word;
            while (context.measureText(current).width > 1090) {
              const split = Math.max(
                1,
                Math.floor(
                  (current.length * 1050) / context.measureText(current).width,
                ),
              );
              line(current.slice(0, split));
              current = current.slice(split);
            }
          }
          line(current);
        }
        y += 8;
      }
      pdf.addImage(canvas, "PNG", 0, 0, 210, 297);
      pdf.save(title.replace(/[^\p{L}\p{N} -]/gu, "") + ".pdf");
    } catch {
      setError("Could not download the profile PDF. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        type="button"
        className="cal-btn-secondary"
        disabled={busy}
        onClick={download}
      >
        {busy ? "Preparing PDF…" : "Download profile PDF"}
      </button>
      {error && <span role="alert">{error}</span>}
    </>
  );
}
