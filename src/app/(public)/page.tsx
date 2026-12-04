import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { HeroSection } from "@/components/brand/hero-visual";
import "@/components/brand/hero-visual.css";
import {
  SectionHeading,
  VisitCTA,
} from "@/components/ui/public-sections";
import {
  ServicesInfiniteMarquee,
  CertifiedDentistsSection,
} from "@/components/public/public-landing-enhancements";
import { CeRecTechnologySection } from "@/components/public/cerec-technology-section";
import { PublicNoticeBoard } from "@/components/public/public-notice-board";
import { PublicNoticePopup } from "@/components/public/public-notice-popup";
import { ClinicFilm } from "@/components/public/clinic-film";
import { ClinicDirectory, WelfareServices } from "@/components/public/clinic-directory";
import { faqs } from "@/data/fixtures/public";

export const dynamic = "force-dynamic";

export default function HomePage() {
  return (
    <>
      <PublicNoticePopup />
      <HeroSection>
        <div className="hero-copy">
          <div className="hero-top-badge">
            <span className="hero-pulse-dot" />
            <span>CEREC CAD/CAM DIGITAL RESTORATIVE DENTISTRY</span>
          </div>
          <h1>
            CEREC Digital
            <br />
            Dentistry at
            <br />
            <span className="smile-word">
              Ale Dental.
              <svg viewBox="0 0 270 22" fill="none" aria-hidden="true">
                <path
                  d="M4 12C69 1 153 0 265 13M39 19c71-9 141-8 198-1"
                  stroke="currentColor"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h1>
          <p>
            Experience modern single-visit ceramic restorations, precision 3D digital impressions,
            and chairside crowns at Ale Dental in Butwal. No messy impression trays,
            no weeks of waiting—just precision digital smiles in a single appointment.
          </p>
          <div className="hero-actions">
            <Link href="/book" className="button hero-btn-primary">
              Book Appointment <Icon name="outward" />
            </Link>
            <a href="#cerec-technology" className="button hero-btn-secondary">
              Explore CEREC <Icon name="arrow" />
            </a>
            <Link href="/login" className="text-link hero-btn-link">
              <Icon name="shield" size={17} /> Staff & Doctor Portal
            </Link>
          </div>
          <div className="hero-footnote">
            <span className="mini-icon">
              <Icon name="heart" size={17} />
            </span>
            <span>Available at our Butwal Head Office. Request your chairside digital consultation today.</span>
          </div>
        </div>
      </HeroSection>

      <div className="care-strip container">
        <div className="care-strip-card">
          <Icon name="tooth" />
          <div>
            <strong>Personalised care</strong>
            <small>From your first consultation</small>
          </div>
        </div>
        <div className="care-strip-card">
          <Icon name="pin" />
          <div>
            <strong>Find your branch</strong>
            <small>Butwal and Tansen</small>
          </div>
        </div>
        <div className="care-strip-card">
          <Icon name="calendar" />
          <div>
            <strong>Planned around you</strong>
            <small>Discuss your treatment options</small>
          </div>
        </div>
        <div className="care-strip-card">
          <Icon name="shield" />
          <div>
            <strong>Connected records</strong>
            <small>One patient ID across branches</small>
          </div>
        </div>
      </div>

      <div className="section container clinic-film-layout"><WelfareServices /><ClinicFilm /></div>

      {/* Services Section with Infinite Scrolling Cards */}
      <section className="section container">
        <div className="section-top">
          <SectionHeading
            eyebrow="OUR SERVICES"
            title="Comprehensive Dental Care for the Whole Family"
            description="Explore our specialized services. Seamless automatic marquee - hover to pause."
          />
          <Link className="text-link" href="/services">
            View all services <Icon name="outward" />
          </Link>
        </div>
        <ServicesInfiniteMarquee />
      </section>

      {/* Certified Dentists & Specialists Section */}
      <section className="section container">
        <div className="section-top">
          <SectionHeading
            eyebrow="CERTIFIED DENTISTS & SPECIALISTS"
            title="Experienced Dental Specialists You Can Trust"
            description="Our team of certified dental surgeons, orthodontists, and periodontists registered with the Nepal Medical Council (NMC)."
          />
          <Link className="text-link" href="/book">
            Book consultation <Icon name="outward" />
          </Link>
        </div>
        <CertifiedDentistsSection />
      </section>

      {/* Advanced CeRec Technology Section (Butwal Clinic Specialty) */}
      <CeRecTechnologySection />

      <section className="journey-section">
        <div className="container journey-layout">
          <div>
            <span className="eyebrow">
              <span />
              YOUR VISIT, SIMPLIFIED
            </span>
            <h2>
              Less wondering.
              <br />
              More looking forward.
            </h2>
            <p>
              A clear next step makes all the difference.
              <br />
              Here’s how an appointment request will work.
            </p>
            <Link href="/book" className="text-link">
              Let’s get you started <Icon name="arrow" />
            </Link>
          </div>
          <div className="journey-steps">
            {[
              {
                title: "Find your place",
                text: "Choose a branch and tell us what brings you in.",
                icon: "pin" as const,
              },
              {
                title: "Make time for your smile",
                text: "Pick a preferred date. The team confirms availability.",
                icon: "calendar" as const,
              },
              {
                title: "Come as you are",
                text: "Bring your questions. Take the next step together.",
                icon: "smile" as const,
              },
            ].map((step, index) => (
              <article key={step.title}>
                <span className="step-number">0{index + 1}</span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </div>
                <Icon name={step.icon} size={25} />
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section container">
        <div className="section-top">
          <SectionHeading
            eyebrow="A PLACE FOR YOUR SMILE"
            title="Care, a little closer to home."
            description="Explore our multi-branch network across Butwal and Palpa Tansen."
          />
          <Link className="text-link" href="/branches">
            Explore branches <Icon name="outward" />
          </Link>
        </div>
        <ClinicDirectory />
      </section>

      {/* Official Notice Board Section */}
      <PublicNoticeBoard />

      <section id="questions" className="section container faq-layout">
        <SectionHeading
          eyebrow="A LITTLE CLARITY"
          title="Good questions. Clear answers."
          description="A few things to know before your next visit."
        />
        <div className="faq-list">
          {faqs.map((faq, index) => (
            <details key={faq.question} open={index === 0}>
              <summary>
                {faq.question}
                <Icon name="down" size={18} />
              </summary>
              <p>{faq.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <VisitCTA />
    </>
  );
}
