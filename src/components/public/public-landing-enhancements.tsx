"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { services } from "@/data/fixtures/public";
import "./public-landing-enhancements.css";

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

export type PublicDoctorProfile = { id: string; name: string; specialty: string | null; qualifications: string | null; branches: string[]; description: string; services: string; photo: string };

export function DoctorProfiles({ doctors, ne }: { doctors: PublicDoctorProfile[]; ne: boolean }) {
  const [expanded, setExpanded] = useState(false);
  return <>
    <div className="clinic-doctor-grid">{(expanded ? doctors : doctors.slice(0, 6)).map(doctor => (
      <article className="clinic-doctor-card" key={doctor.id}>
        <header>{doctor.photo ? <Image unoptimized src={doctor.photo} width={56} height={56} alt="" /> : <span aria-hidden="true">{doctor.name.replace(/^Dr\.?\s+/i, "").split(/\s+/).slice(0, 2).map(word => word[0]).join("")}</span>}
          <div><h3>{doctor.name}</h3>{doctor.specialty && <p>{doctor.specialty}</p>}</div>
        </header>
        {doctor.qualifications && <p>{doctor.qualifications}</p>}
        {doctor.description && <p>{doctor.description}</p>}
        {doctor.services && <p>{doctor.services}</p>}
        <footer>{doctor.branches.join(" · ")}</footer>
      </article>
    ))}</div>
    {doctors.length > 6 && <button type="button" className="button button-small" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? (ne ? "कम देखाउनुहोस्" : "Show fewer doctors") : (ne ? "सबै चिकित्सक हेर्नुहोस्" : "View all doctors")}</button>}
  </>;
}
