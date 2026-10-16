import type { Metadata } from "next";
import { BookingForm } from "@/features/public-booking/booking-form";
import { branches, services } from "@/data/fixtures/public";
import { nepalToday } from "@/lib/dates";
import { publicBookingOptions } from "@/server/scheduling/appointment-requests";

export const metadata: Metadata = { title: "Request a visit" };
export const dynamic = "force-dynamic";

export default async function BookPage({
  searchParams,
}: {
  searchParams: Promise<{ branch?: string; service?: string; demo?: string }>;
}) {
  const params = await searchParams;
  const demo = params.demo === "1";
  let catalogue;
  if (!demo) {
    try { catalogue = await publicBookingOptions(); }
    catch { return <main className="container" style={{ paddingBlock: 80 }}><h1>Appointment requests are temporarily unavailable</h1><p>Please try again later or contact the clinic. No request has been sent.</p></main>; }
  }
  const branch = (catalogue?.branches ?? branches).find((item) => item.id === params.branch || ("code" in item && item.code === params.branch) || item.name.toLowerCase() === params.branch)?.id ?? "";
  const service = (catalogue?.services ?? services).find((item) => item.id === params.service || ("code" in item && item.code === params.service))?.id ?? "";
  return (
    <div className="booking-page">
      <div className="container">
        <div className="booking-intro">
          <span className="eyebrow">
            <span />
            ONLINE APPOINTMENT REQUEST
          </span>
          <h1>Request a dental appointment</h1>
          <div className="booking-intro-notice">
            <strong>
              {demo ? "Preview form. Do not enter real patient information." : "Local development: use fictional details only. Requests are saved for staff review."}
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
          catalogue={catalogue}
        />
      </div>
    </div>
  );
}
