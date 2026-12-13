import type { Metadata } from "next";
import { BookingForm } from "@/features/public-booking/booking-form";
import { loadPublicBookingPageData, type BookingPageParams } from "@/features/public-booking/booking-page-data";
import { nepalToday } from "@/lib/dates";

export const metadata: Metadata = { title: "Book an Appointment" };
export const dynamic = "force-dynamic";

export default async function EmbedBookPage({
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
      <div className="container" style={{ paddingBlock: 48 }}>
        <h1>Appointment requests are temporarily unavailable</h1>
        <p>Please try again later or contact the clinic. No request has been sent.</p>
      </div>
    );
  }

  return (
    <div className="booking-page" style={{ paddingBlock: 24 }}>
      <div className="container">
        <div className="booking-intro" style={{ marginBottom: 20 }}>
          <span className="eyebrow">
            <span />
            ALE DENTAL — ONLINE APPOINTMENT REQUEST
          </span>
          <h1>Request a dental appointment</h1>
          <p>
            Choose a branch and preferred time. Our team will confirm
            availability before a visit is booked.
          </p>
        </div>
        <BookingForm
          key={`${data.branch}-${data.service}-${data.doctor}`}
          initialDoctor={data.doctor}
          unavailableDoctor={data.unavailableDoctor}
          initialBranch={data.branch}
          initialService={data.service}
          today={nepalToday()}
          catalogue={data.catalogue}
        />
      </div>
    </div>
  );
}
