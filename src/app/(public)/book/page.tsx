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
          <p className="booking-intro-translation">बिरामी अनलाइन दर्ता फारम</p>
          <div className="booking-intro-notice">
            <strong>
              Preview form. Do not enter real patient information.
            </strong>
            <p>
              Choose a branch and preferred time. The team will confirm
              availability before a visit is booked.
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
