import type { Metadata } from "next";
import { BookingForm } from "@/features/public-booking/booking-form";
import { loadPublicBookingPageData, type BookingPageParams } from "@/features/public-booking/booking-page-data";
import { nepalToday } from "@/lib/dates";

export const metadata: Metadata = { title: "Request a visit" };
export const dynamic = "force-dynamic";

export default async function BookPage({
  searchParams,
}: {
  searchParams: Promise<BookingPageParams>;
}) {
  const params = await searchParams;
  let data;
  try {
    data = await loadPublicBookingPageData(params);
  } catch {
    return (
      <main className="container" style={{ paddingBlock: 80 }}>
        <h1>Appointment requests are temporarily unavailable</h1>
        <p>Please try again later or contact the clinic. No request has been sent.</p>
      </main>
    );
  }
  const { demo, catalogue, branch, service } = data;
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
          key={`${branch}-${service}-${data.doctor}`}
          initialDoctor={data.doctor}
          unavailableDoctor={data.unavailableDoctor}
          initialBranch={branch}
          initialService={service}
          today={nepalToday()}
          catalogue={catalogue}
        />
      </div>
    </div>
  );
}
