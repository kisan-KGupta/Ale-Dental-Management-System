import Link from "next/link";
import { ArrowLeft, Calendar, CheckCircle2, Clock, Globe, MapPin } from "lucide-react";
import type { PublicDoctorProfile } from "./meet-our-dentists";
import "./doctor-profile-page.css";

function getInitials(name: string): string {
  const parts = name.replace(/^Dr\.?\s+/i, "").trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0]?.[0] || ""}${parts[1]?.[0] || ""}`.toUpperCase();
  }
  return (parts[0]?.slice(0, 2) || "DR").toUpperCase();
}

export function DoctorProfilePage({ doctor }: { doctor: PublicDoctorProfile }) {
  const credentials = [
    ["Designation", doctor.specialty],
    ["Graduation", doctor.qualifications],
    ["Post Graduation", doctor.postGraduation],
    ["NMC No.", doctor.licenseNumber],
    ["Experience", doctor.experience],
  ].filter(([, value]) => value?.trim());

  const servicesList = (doctor.services || "")
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <section className="container doc-profile-page-wrap">
      <Link href="/#meet-our-dentists" className="doc-profile-back-link">
        <ArrowLeft size={16} />
        <span>Back to Meet Our Dentists</span>
      </Link>

      <article className="doc-profile-sheet">
        <div className="doc-profile-photo-box">
            {doctor.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={doctor.photo} alt={doctor.name} className="doc-profile-photo" />
            ) : (
              <div className="doc-profile-photo-fallback" aria-hidden="true">
                <span>{getInitials(doctor.name)}</span>
              </div>
            )}
          </div>

        <div className="doc-profile-sections">
          <header className="doc-profile-heading">
            <h1>{doctor.name}</h1>
            {doctor.bookable && <Link href={`/book?doctor=${encodeURIComponent(doctor.id)}`} className="button">
              Book Appointment
            </Link>}
          </header>
          {doctor.verificationStatus === "VERIFIED" && <span className="doc-profile-verified-badge"><CheckCircle2 size={16} /> NMC Verified</span>}
          {doctor.description && <p className="doc-profile-bio">{doctor.description}</p>}
          {credentials.length > 0 && <dl className="doc-credentials">
            {credentials.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>}
          {servicesList.length > 0 && (
            <section className="doc-profile-block">
              <h2>Specialization &amp; Services</h2>
              <div className="doc-profile-service-pills">
                {servicesList.map((srv, idx) => (
                  <span key={idx} className="doc-profile-service-pill">
                    {srv}
                  </span>
                ))}
              </div>
            </section>
          )}

          <section className="doc-profile-block">
            <h2>Availability</h2>
            <ul className="doc-profile-availability">
              {doctor.availableDays && <li><Calendar size={17} /> {doctor.availableDays}</li>}
              {doctor.consultationHours && <li><Clock size={17} /> {doctor.consultationHours}</li>}
              <li>
                <MapPin size={17} aria-hidden="true" />
                <span>{doctor.branches.length ? doctor.branches.join(" · ") : "Ale Dental Clinic"}</span>
              </li>
              {doctor.languages && (
                <li>
                  <Globe size={17} aria-hidden="true" />
                  <span>{doctor.languages}</span>
                </li>
              )}
            </ul>
          </section>
        </div>


      </article>
    </section>
  );
}
