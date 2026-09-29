import type { Metadata } from "next";
import { BookingForm } from "@/features/public-booking/booking-form";
import { branches, services } from "@/data/fixtures/public";
import { nepalToday } from "@/lib/dates";

export const metadata: Metadata = { title: "Request a visit" };
export const dynamic = "force-dynamic";

export default async function BookPage({
  searchParams,
}: {
  searchParams: Promise<{ branch?: string; service?: string }>;
}) {
  const params = await searchParams;
  const branch = branches.some((item) => item.id === params.branch)
    ? params.branch
    : "";
  const service = services.some((item) => item.id === params.service)
    ? params.service
    : "";
  return (
    <div className="booking-page">
      <div className="container">
        <div className="booking-intro">
          <span className="eyebrow">
            <span />
            ONLINE APPOINTMENT BOOKING
          </span>
          <h1>Patient Online Registration Form</h1>
          <p style={{ fontSize: "16px", color: "#0f2b5c", fontWeight: "700", marginTop: "2px" }}>
            बिरामी अनलाइन दर्ता फारम
          </p>
          <div style={{ marginTop: "14px", padding: "12px 18px", background: "#f8fafc", borderRadius: "10px", border: "1px solid #e2e8f0", fontSize: "12.5px", color: "#475569", lineHeight: "1.6" }}>
            <strong style={{ color: "#e06222" }}>*** All informations provided here are confidentials. (यहाँ प्रदान गरिएका सबै जानकारी गोप्य रहनेछन्) ***</strong>
            <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#64748b" }}>
              Please fill out this registration form to book your appointment. Providing accurate information will help us serve you better. Thank you! (तपाईंको अपोइन्टमेन्ट बुक गर्न कृपया यो दर्ता फारम भर्नुहोस)
            </p>
          </div>
        </div>
        <BookingForm
          key={`${branch}-${service}`}
          initialBranch={branch}
          initialService={service}
          today={nepalToday()}
        />
      </div>
    </div>
  );
}
