"use client";

import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { services } from "@/data/fixtures/public";
import "./public-landing-enhancements.css";

export const certifiedDoctors = [
  {
    id: "D1",
    name: "Dr. Manoj Ale",
    role: "Medical Director & Branch Head",
    specialty: "Consultant Dental Surgeon",
    qualifications: "BDS (BPKIHS)",
    nmcNo: "31245678",
    experience: "14+ Years Clinical Practice",
    branch: "Ale Dental Clinic - Butwal Hospital Line",
    initials: "MA",
    badgeColor: "#24358b",
  },
  {
    id: "D2",
    name: "Dr. Birat Thapa",
    role: "Senior Consultant",
    specialty: "Oral & Maxillofacial Surgeon",
    qualifications: "BDS, MDS (Maxillofacial Surgery)",
    nmcNo: "43219800",
    experience: "10+ Years Surgical Practice",
    branch: "Bhupusainik Dental - Butwal Hospital Line",
    initials: "BT",
    badgeColor: "#1e3a8a",
  },
  {
    id: "D7",
    name: "Dr. Barsa Thapa",
    role: "Consultant Specialist",
    specialty: "Periodontist & Implantologist",
    qualifications: "BDS, MDS (Periodontics & Implants)",
    nmcNo: "88992211",
    experience: "8+ Years Gum & Implant Surgery",
    branch: "Ale Dental Clinic - Butwal Hospital Line",
    initials: "BT",
    badgeColor: "#047857",
  },
  {
    id: "D5",
    name: "Dr. Priya Ale",
    role: "Dental Surgeon",
    specialty: "Aesthetic & General Dentistry",
    qualifications: "BDS (Tribhuvan University)",
    nmcNo: "54231890",
    experience: "6+ Years Restorative Care",
    branch: "Ale Dental Clinic - Butwal",
    initials: "PA",
    badgeColor: "#d97706",
  },
  {
    id: "D6",
    name: "Dr. Gyanendra Jha",
    role: "Visiting Consultant",
    specialty: "Consultant Orthodontist",
    qualifications: "BDS, MDS (Orthodontics & Dentofacial)",
    nmcNo: "66555532",
    experience: "12+ Years Orthodontic Alignments",
    branch: "Ale Dental Clinic & Bhupusainik Dental",
    initials: "GJ",
    badgeColor: "#4f46e5",
  },
  {
    id: "D3",
    name: "Dr. Santosh Kandel",
    role: "Consultant Prosthodontist",
    specialty: "Prosthodontist & Crown/Bridge Specialist",
    qualifications: "BDS, MDS (Prosthodontics)",
    nmcNo: "55667788",
    experience: "9+ Years Prosthetic Dentistry",
    branch: "Ale Dental Clinic - Butwal",
    initials: "SK",
    badgeColor: "#0284c7",
  },
];

/**
 * Infinite Scrolling Service Cards Marquee
 * Continuous smooth horizontal loop, pauses on hover, mobile friendly.
 */
export function ServicesInfiniteMarquee() {
  // Duplicate services list to create a seamless infinite loop
  const marqueeItems = [...services, ...services];

  return (
    <div className="services-marquee-wrapper" aria-label="Interactive dental services marquee">
      <div className="services-marquee-track">
        {marqueeItems.map((service, idx) => (
          <article
            key={`${service.id}-${idx}`}
            className="services-marquee-card"
          >
            <div className="smc-header">
              <span className={`smc-icon smc-icon-${idx % 4}`}>
                <Icon name={service.icon} size={24} />
              </span>
              <span className="smc-category">{service.category}</span>
            </div>
            <h3 className="smc-title">{service.name}</h3>
            <p className="smc-desc">{service.description}</p>
            <div className="smc-footer">
              <Link
                href={`/book?service=${service.id}`}
                className="smc-link"
                title={`Book consultation for ${service.name}`}
              >
                <span>Consult</span>
                <Icon name="outward" size={15} />
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

/**
 * Certified Dentists and Specialists Showcase
 */
export function CertifiedDentistsSection() {
  return (
    <div className="doctors-showcase-grid">
      {certifiedDoctors.map((doc) => (
        <article key={doc.id} className="doctor-feature-card">
          <div className="dfc-avatar-wrap">
            <div
              className="dfc-avatar"
              style={{
                background: `linear-gradient(135deg, ${doc.badgeColor} 0%, #24358b 100%)`,
              }}
            >
              <span>{doc.initials}</span>
            </div>
            <span className="dfc-verified-badge" title="Verified Nepal Medical Council Doctor">
              <Icon name="check" size={13} /> NMC Verified
            </span>
          </div>

          <div className="dfc-body">
            <div className="dfc-title-row">
              <h3 className="dfc-name">{doc.name}</h3>
              <span className="dfc-nmc">NMC: {doc.nmcNo}</span>
            </div>

            <div className="dfc-specialty">{doc.specialty}</div>
            <div className="dfc-qualifications">{doc.qualifications}</div>

            <div className="dfc-meta-list">
              <div className="dfc-meta-item">
                <Icon name="shield" size={14} className="dfc-meta-icon" />
                <span>{doc.experience}</span>
              </div>
              <div className="dfc-meta-item">
                <Icon name="pin" size={14} className="dfc-meta-icon" />
                <span className="dfc-branch-text">{doc.branch}</span>
              </div>
            </div>

            <div className="dfc-action-row">
              <Link
                href={`/book?doctor=${encodeURIComponent(doc.name)}`}
                className="button button-small dfc-book-btn"
              >
                <span>Book with Doctor</span>
                <Icon name="outward" size={14} />
              </Link>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
