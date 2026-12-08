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
  const roleLine = [doctor.qualifications, doctor.specialty].filter(Boolean).join(" · ");
  const expLine = doctor.experience.trim()
    ? /experience/i.test(doctor.experience)
      ? doctor.experience.trim()
      : `${doctor.experience.trim()} Experience`
    : "";

  const qualificationList = (doctor.qualifications || "")
    .split(/[,;\n]+/)
    .map((q) => q.trim())
    .filter(Boolean);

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
        {/* Top Header */}
        <header className="doc-profile-header">
          <div className="doc-profile-photo-box">
            {doctor.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={doctor.photo} alt={doctor.name} className="doc-profile-photo" />
            ) : (
              <div className="doc-profile-photo-fallback" aria-hidden="true">
                {getInitials(doctor.name)}
              </div>
            )}
          </div>

          <div className="doc-profile-identity">
            <h1>{doctor.name}</h1>
            {roleLine && <p className="doc-profile-subtitle">{roleLine}</p>}

            {doctor.verificationStatus === "VERIFIED" && (
              <span className="doc-profile-verified-badge">
                <CheckCircle2 size={14} aria-hidden="true" />
                <span>NMC Verified</span>
              </span>
            )}

            <div className="doc-profile-credentials">
              {doctor.licenseNumber && <p>NMC Registration No: {doctor.licenseNumber}</p>}
              {expLine && <p>{expLine}</p>}
            </div>
          </div>
        </header>

        <hr className="doc-profile-divider" />

        {/* Body Sections */}
        <div className="doc-profile-sections">
          <section className="doc-profile-block">
            <h2>About Doctor</h2>
            <p className="doc-profile-bio">
              {doctor.description ||
                "An experienced dental professional dedicated to providing quality dental care and helping patients maintain healthy smiles."}
            </p>
          </section>

          {qualificationList.length > 0 && (
            <section className="doc-profile-block">
              <h2>Education &amp; Qualifications</h2>
              <ul className="doc-profile-qual-list">
                {qualificationList.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </section>
          )}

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
              <li>
                <Calendar size={17} aria-hidden="true" />
                <span>{doctor.availableDays || "Sunday – Friday"}</span>
              </li>
              <li>
                <Clock size={17} aria-hidden="true" />
                <span>{doctor.consultationHours || "10:00 AM – 5:00 PM"}</span>
              </li>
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

        <footer className="doc-profile-footer">
          <Link
            href={`/book?doctor=${encodeURIComponent(doctor.name)}`}
            className="doc-profile-book-btn"
          >
            Book Appointment
          </Link>
        </footer>
      </article>
    </section>
  );
}
