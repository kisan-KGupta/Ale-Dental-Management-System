"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Search, Users, X } from "lucide-react";
import "./meet-our-dentists.css";

export type PublicDoctorProfile = {
  id: string;
  name: string;
  specialty: string | null;
  qualifications: string | null;
  postGraduation?: string | null;
  bookable?: boolean;
  licenseNumber: string | null;
  branches: string[];
  description: string;
  services: string;
  photo: string;
  experience: string;
  verificationStatus: "PENDING" | "VERIFIED" | "UNVERIFIED";
  languages: string;
  availableDays: string;
  consultationHours: string;
  showOnWebsite: boolean;
  featureOnHomepage: boolean;
};

const HOMEPAGE_PREVIEW_LIMIT = 4;

function getInitials(name: string): string {
  const parts = name.replace(/^Dr\.?\s+/i, "").trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0]?.[0] || ""}${parts[1]?.[0] || ""}`.toUpperCase();
  }
  return (parts[0]?.slice(0, 2) || "DR").toUpperCase();
}

function formatExperience(exp: string): string {
  const trimmed = exp.trim();
  if (!trimmed) return "";
  return /experience/i.test(trimmed) ? trimmed : `${trimmed} Experience`;
}

function DoctorCard({ doctor, ne }: { doctor: PublicDoctorProfile; ne: boolean }) {
  const roleLine = [doctor.qualifications, doctor.specialty].filter(Boolean).join(" · ");
  const expLine = formatExperience(doctor.experience);

  return (
    <article className="meet-doctor-card">
      <div className="meet-doctor-photo-wrap">
        {doctor.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={doctor.photo} alt={doctor.name} className="meet-doctor-photo" />
        ) : (
          <div className="meet-doctor-photo-fallback" aria-hidden="true">
            <span>{getInitials(doctor.name)}</span>
          </div>
        )}
      </div>

      <div className="meet-doctor-body">
        <h3>{doctor.name}</h3>
        {roleLine && <p className="meet-doctor-role">{roleLine}</p>}

        {doctor.verificationStatus === "VERIFIED" && (
          <div className="meet-doctor-verified">
            <CheckCircle2 size={14} aria-hidden="true" />
            <span>NMC Verified</span>
          </div>
        )}

        <div className="meet-doctor-meta">
          {doctor.licenseNumber && <p>NMC No: {doctor.licenseNumber}</p>}
          {expLine && <p>{expLine}</p>}
        </div>

        <Link href={`/doctors/${doctor.id}`} className="meet-view-profile-btn">
          {ne ? "प्रोफाइल हेर्नुहोस्" : "View Profile"}
        </Link>
      </div>
    </article>
  );
}

export function MeetOurDentists({
  doctors,
  ne = false,
}: {
  doctors: PublicDoctorProfile[];
  ne?: boolean;
}) {
  const [search, setSearch] = useState("");
  const [selectedSpecialty, setSelectedSpecialty] = useState("ALL");
  const [modalOpen, setModalOpen] = useState(false);

  const visibleDoctors = useMemo(() => {
    const list = doctors.filter((d) => d.showOnWebsite !== false);
    return [...list].sort((a, b) => {
      if (a.featureOnHomepage !== b.featureOnHomepage) {
        return a.featureOnHomepage ? -1 : 1;
      }
      if (Boolean(a.photo) !== Boolean(b.photo)) {
        return a.photo ? -1 : 1;
      }
      return a.name.localeCompare(b.name);
    });
  }, [doctors]);

  const specialtyOptions = useMemo(() => {
    const set = new Set<string>();
    for (const d of visibleDoctors) {
      if (d.specialty && d.specialty.trim()) {
        set.add(d.specialty.trim());
      }
    }
    return Array.from(set);
  }, [visibleDoctors]);

  const filteredDoctors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visibleDoctors.filter((d) => {
      const matchesSpecialty =
        selectedSpecialty === "ALL" ||
        (d.specialty ?? "").trim().toLowerCase() === selectedSpecialty.toLowerCase();
      const matchesQuery =
        !q ||
        d.name.toLowerCase().includes(q) ||
        (d.specialty ?? "").toLowerCase().includes(q) ||
        (d.qualifications ?? "").toLowerCase().includes(q);
      return matchesSpecialty && matchesQuery;
    });
  }, [visibleDoctors, search, selectedSpecialty]);

  useEffect(() => {
    if (!modalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [modalOpen]);

  if (!visibleDoctors.length) return null;

  const previewDoctors = filteredDoctors.slice(0, HOMEPAGE_PREVIEW_LIMIT);
  const hasMore = visibleDoctors.length > HOMEPAGE_PREVIEW_LIMIT;

  return (
    <section id="meet-our-dentists" className="section container meet-dentists-section">
      <div className="meet-dentists-header">
        <div>
          <h2>{ne ? "हाम्रा दन्त चिकित्सकहरू" : "Meet Our Dentists"}</h2>
          <p>
            {ne
              ? "अनुभवी विशेषज्ञ चिकित्सकहरू, विश्वसनीय र आत्मीय उपचार सेवा।"
              : "Experienced professionals, compassionate care."}
          </p>
        </div>
        <div className="meet-header-actions">
          <span className="meet-team-pill">{ne ? "हाम्रो टिम" : "Our Team"}</span>
          {hasMore && (
            <button
              type="button"
              className="meet-see-all-top-btn"
              onClick={() => setModalOpen(true)}
            >
              <Users size={15} aria-hidden="true" />
              <span>
                {ne
                  ? `सबै चिकित्सक हेर्नुहोस् (${visibleDoctors.length})`
                  : `See All Doctors (${visibleDoctors.length})`}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Search Bar */}
      <div className="meet-search-wrap">
        <Search size={18} className="meet-search-icon" aria-hidden="true" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={ne ? "नामबाट चिकित्सक खोज्नुहोस्..." : "Search doctor by name..."}
          aria-label={ne ? "नामबाट चिकित्सक खोज्नुहोस्" : "Search doctor by name"}
          className="meet-search-input"
        />
      </div>

      {/* Specialty Filter Pills */}
      {specialtyOptions.length > 0 && (
        <div className="meet-filter-pills" role="tablist" aria-label="Filter dentists by designation">
          <button
            type="button"
            role="tab"
            aria-selected={selectedSpecialty === "ALL"}
            className={`meet-filter-pill ${selectedSpecialty === "ALL" ? "is-active" : ""}`}
            onClick={() => setSelectedSpecialty("ALL")}
          >
            {ne ? "सबै चिकित्सक" : "All Doctors"}
          </button>
          {specialtyOptions.map((spec) => (
            <button
              key={spec}
              type="button"
              role="tab"
              aria-selected={selectedSpecialty === spec}
              className={`meet-filter-pill ${selectedSpecialty === spec ? "is-active" : ""}`}
              onClick={() => setSelectedSpecialty(spec)}
            >
              {spec}
            </button>
          ))}
        </div>
      )}

      {/* Compact 4-Doctor Preview Grid */}
      {previewDoctors.length > 0 ? (
        <div className="meet-doctors-grid">
          {previewDoctors.map((doctor) => (
            <DoctorCard key={doctor.id} doctor={doctor} ne={ne} />
          ))}
        </div>
      ) : (
        <p className="meet-empty-state">
          {ne
            ? "तपाईंको खोज अनुसार कुनै चिकित्सक फेला परेनन्।"
            : "No doctors matched your search or filter."}
        </p>
      )}

      {/* Bottom See All Doctors Button */}
      {hasMore && (
        <div className="meet-see-all-footer">
          <button
            type="button"
            className="meet-see-all-btn"
            onClick={() => setModalOpen(true)}
          >
            <Users size={17} aria-hidden="true" />
            <span>
              {ne
                ? `सबै ${visibleDoctors.length} चिकित्सकहरू हेर्नुहोस्`
                : `See All Doctors (${visibleDoctors.length})`}
            </span>
          </button>
        </div>
      )}

      {/* Big Screen Popup Modal for All Doctors */}
      {modalOpen && (
        <div
          className="meet-modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div
            className="meet-modal-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="meet-modal-title"
          >
            <header className="meet-modal-header">
              <div>
                <h2 id="meet-modal-title">
                  {ne ? "हाम्रा सबै दन्त चिकित्सकहरू" : "All Our Dentists"}
                </h2>
                <p>
                  {ne
                    ? `जम्मा ${filteredDoctors.length} चिकित्सकहरू`
                    : `Showing ${filteredDoctors.length} of ${visibleDoctors.length} doctors`}
                </p>
              </div>
              <button
                type="button"
                className="meet-modal-close"
                onClick={() => setModalOpen(false)}
                aria-label="Close all doctors popup"
              >
                <X size={20} />
              </button>
            </header>

            <div className="meet-modal-controls">
              <div className="meet-search-wrap" style={{ marginBottom: 0 }}>
                <Search size={18} className="meet-search-icon" aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={ne ? "नामबाट चिकित्सक खोज्नुहोस्..." : "Search doctor by name..."}
                  aria-label={ne ? "नामबाट चिकित्सक खोज्नुहोस्" : "Search doctor by name"}
                  className="meet-search-input"
                />
              </div>

              {specialtyOptions.length > 0 && (
                <div className="meet-filter-pills" style={{ marginBottom: 0 }}>
                  <button
                    type="button"
                    className={`meet-filter-pill ${selectedSpecialty === "ALL" ? "is-active" : ""}`}
                    onClick={() => setSelectedSpecialty("ALL")}
                  >
                    {ne ? "सबै चिकित्सक" : "All Doctors"}
                  </button>
                  {specialtyOptions.map((spec) => (
                    <button
                      key={spec}
                      type="button"
                      className={`meet-filter-pill ${selectedSpecialty === spec ? "is-active" : ""}`}
                      onClick={() => setSelectedSpecialty(spec)}
                    >
                      {spec}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="meet-modal-body">
              {filteredDoctors.length > 0 ? (
                <div className="meet-modal-grid">
                  {filteredDoctors.map((doctor) => (
                    <DoctorCard key={doctor.id} doctor={doctor} ne={ne} />
                  ))}
                </div>
              ) : (
                <p className="meet-empty-state">
                  {ne
                    ? "तपाईंको खोज अनुसार कुनै चिकित्सक फेला परेनन्।"
                    : "No doctors matched your search or filter."}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
