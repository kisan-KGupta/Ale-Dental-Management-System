"use client";

import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { HeroSection } from "@/components/brand/hero-visual";
import "@/components/brand/hero-visual.css";
import {
  ServicesInfiniteMarquee,
  CertifiedDentistsSection,
} from "@/components/public/public-landing-enhancements";
import { CeRecTechnologySection } from "@/components/public/cerec-technology-section";
import { PublicNoticeBoard } from "@/components/public/public-notice-board";
import { PublicNoticePopup } from "@/components/public/public-notice-popup";
import { ClinicFilm } from "@/components/public/clinic-film";
import { ClinicDirectory, WelfareServices } from "@/components/public/clinic-directory";
import { VisitCTAClient } from "@/components/public/visit-cta-client";
import { faqs } from "@/data/fixtures/public";
import { useLanguage } from "@/lib/i18n/language-context";

const faqsNe = [
  {
    question: "अनलाइन अपोइन्टमेन्ट अनुरोध कसरी काम गर्छ?",
    answer:
      "तपाईंले शाखा, सेवा र उपयुक्त मिति/समय छान्नुहुन्छ। हाम्रो क्लिनिक टिमले उपलब्धता जाँच गरी तपाईंको अपोइन्टमेन्ट पुष्टि गर्न सम्पर्क गर्नेछ।",
  },
  {
    question: "के पहिलो पटक आउँदा पुरानो रिपोर्ट ल्याउनुपर्छ?",
    answer:
      "तपाईंसँग पुराना एक्स-रे, औषधिको सूची वा प्रयोगशाला रिपोर्ट भएमा साथमा ल्याउनु राम्रो हुन्छ। नभएमा पनि हाम्रा चिकित्सकले जाँच गरी सल्लाह दिनुहुनेछ।",
  },
  {
    question: "एक शाखामा दर्ता भएको बिरामी अर्को शाखामा जान मिल्छ?",
    answer:
      "मिल्छ। आले डेण्टलमा एउटै बिरामी पहिचान (Patient ID) प्रणाली छ, जसले बुटवल र पाल्पा तानसेन शाखामा सेवा लिन सहज बनाउँछ।",
  },
  {
    question: "ECHS तथा कल्याणकारी सेवा उपलब्ध छ?",
    answer:
      "छ। भूपू सैनिक तथा परिवारका लागि ECHS सेवा तथा विशेष दन्त सेवाहरू क्लिनिकको नियमअनुसार उपलब्ध छन्।",
  },
];

export function HomePageClient() {
  const { language } = useLanguage();
  const ne = language === "ne";

  const activeFaqs = ne ? faqsNe : faqs;

  const journeySteps = ne
    ? [
        {
          title: "आफ्नो शाखा छान्नुहोस्",
          text: "बुटवल वा पाल्पा तानसेन शाखा छान्नुहोस् र सेवाको जानकारी दिनुहोस्।",
          icon: "pin" as const,
        },
        {
          title: "उपयुक्त समय छान्नुहोस्",
          text: "आफूलाई सहज मिति छान्नुहोस्। क्लिनिक टिमले समय पुष्टि गर्नेछ।",
          icon: "calendar" as const,
        },
        {
          title: "निश्चिन्त भई क्लिनिक आउनुहोस्",
          text: "आफ्ना प्रश्नहरू राख्नुहोस् र विशेषज्ञ चिकित्सकसँग उपचार सुरु गर्नुहोस्।",
          icon: "smile" as const,
        },
      ]
    : [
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
      ];

  return (
    <>
      <PublicNoticePopup />
      <HeroSection>
        <div className="hero-copy">
          <div className="hero-top-badge">
            <span className="hero-pulse-dot" />
            <span>
              {ne
                ? "CEREC CAD/CAM डिजिटल दन्त रेस्टोरेसन सेवा"
                : "CEREC CAD/CAM DIGITAL RESTORATIVE DENTISTRY"}
            </span>
          </div>
          <h1>
            {ne ? (
              <>
                आले डेण्टलमा
                <br />
                CEREC डिजिटल
                <br />
                <span className="smile-word">
                  दन्त सेवा।
                  <svg viewBox="0 0 270 22" fill="none" aria-hidden="true">
                    <path
                      d="M4 12C69 1 153 0 265 13M39 19c71-9 141-8 198-1"
                      stroke="currentColor"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </>
            ) : (
              <>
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
              </>
            )}
          </h1>
          <p>
            {ne
              ? "बुटवलस्थित आले डेण्टल क्लिनिकमा एकै दिनमा तयार हुने आधुनिक सिरामिक क्राउन, थ्रीडी डिजिटल स्क्यान र विश्वस्तरीय दन्त उपचारको अनुभव लिनुहोस्।"
              : "Experience modern single-visit ceramic restorations, precision 3D digital impressions, and chairside crowns at Ale Dental in Butwal. No messy impression trays, no weeks of waiting—just precision digital smiles in a single appointment."}
          </p>
          <div className="hero-actions">
            <Link href="/book" className="button hero-btn-primary">
              {ne ? "अपोइन्टमेन्ट बुक गर्नुहोस्" : "Book Appointment"} <Icon name="outward" />
            </Link>
            <a href="#cerec-technology" className="button hero-btn-secondary">
              {ne ? "CEREC प्रविधि हेर्नुहोस्" : "Explore CEREC"} <Icon name="arrow" />
            </a>
          </div>
          <div className="hero-footnote">
            <span className="mini-icon">
              <Icon name="heart" size={17} />
            </span>
            <span>
              {ne
                ? "बुटवल मुख्य कार्यालयमा उपलब्ध। आजै डिजिटल दन्त परामर्शका लागि अनुरोध गर्नुहोस्।"
                : "Available at our Butwal Head Office. Request your chairside digital consultation today."}
            </span>
          </div>
        </div>
      </HeroSection>

      <div className="care-strip container">
        <div className="care-strip-card">
          <Icon name="tooth" />
          <div>
            <strong>{ne ? "व्यक्तिगत हेरचाह" : "Personalised care"}</strong>
            <small>{ne ? "पहिलो परामर्शदेखि नै" : "From your first consultation"}</small>
          </div>
        </div>
        <div className="care-strip-card">
          <Icon name="pin" />
          <div>
            <strong>{ne ? "शाखा छान्नुहोस्" : "Find your branch"}</strong>
            <small>{ne ? "बुटवल र पाल्पा तानसेन" : "Butwal and Tansen"}</small>
          </div>
        </div>
        <div className="care-strip-card">
          <Icon name="calendar" />
          <div>
            <strong>{ne ? "तपाईंको समयअनुसार" : "Planned around you"}</strong>
            <small>{ne ? "उपचार विकल्पबारे स्पष्ट सल्लाह" : "Discuss your treatment options"}</small>
          </div>
        </div>
        <div className="care-strip-card">
          <Icon name="shield" />
          <div>
            <strong>{ne ? "जोडिएको अभिलेख" : "Connected records"}</strong>
            <small>{ne ? "सबै शाखामा एउटै बिरामी ID" : "One patient ID across branches"}</small>
          </div>
        </div>
      </div>

      <div className="section container clinic-film-layout">
        <WelfareServices />
        <ClinicFilm />
      </div>

      {/* Services Section with Infinite Scrolling Cards */}
      <section className="section container">
        <div className="section-top">
          <div className="section-heading">
            <span className="eyebrow">
              <span />
              {ne ? "हाम्रा सेवाहरू" : "OUR SERVICES"}
            </span>
            <h2>
              {ne
                ? "सम्पूर्ण परिवारका लागि दन्त उपचार सेवा"
                : "Comprehensive Dental Care for the Whole Family"}
            </h2>
            <p>
              {ne
                ? "हाम्रा विशेषज्ञ दन्त सेवाहरू अवलोकन गर्नुहोस्।"
                : "Explore our specialized services. Seamless automatic marquee - hover to pause."}
            </p>
          </div>
          <Link className="text-link" href="/services">
            {ne ? "सबै सेवाहरू हेर्नुहोस्" : "View all services"} <Icon name="outward" />
          </Link>
        </div>
        <ServicesInfiniteMarquee />
      </section>

      {/* Certified Dentists & Specialists Section */}
      <section className="section container">
        <div className="section-top">
          <div className="section-heading">
            <span className="eyebrow">
              <span />
              {ne ? "प्रमाणित दन्त चिकित्सक तथा विशेषज्ञहरू" : "CERTIFIED DENTISTS & SPECIALISTS"}
            </span>
            <h2>
              {ne
                ? "तपाईंले विश्वास गर्न सक्ने अनुभवी दन्त विशेषज्ञहरू"
                : "Experienced Dental Specialists You Can Trust"}
            </h2>
            <p>
              {ne
                ? "नेपाल मेडिकल काउन्सिल (NMC) मा दर्ता प्राप्त दन्त शल्यचिकित्सक तथा विशेषज्ञहरूको टिम।"
                : "Our team of certified dental surgeons, orthodontists, and periodontists registered with the Nepal Medical Council (NMC)."}
            </p>
          </div>
          <Link className="text-link" href="/book">
            {ne ? "परामर्श बुक गर्नुहोस्" : "Book consultation"} <Icon name="outward" />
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
              {ne ? "तपाईंको क्लिनिक भेट, अझ सरल" : "YOUR VISIT, SIMPLIFIED"}
            </span>
            <h2>
              {ne ? (
                <>
                  कम चिन्ता।
                  <br />
                  बढी मुस्कान।
                </>
              ) : (
                <>
                  Less wondering.
                  <br />
                  More looking forward.
                </>
              )}
            </h2>
            <p>
              {ne ? (
                <>
                  स्पष्ट प्रक्रियाले सबै कुरा सहज बनाउँछ।
                  <br />
                  अपोइन्टमेन्ट अनुरोध यसरी काम गर्छ:
                </>
              ) : (
                <>
                  A clear next step makes all the difference.
                  <br />
                  Here’s how an appointment request will work.
                </>
              )}
            </p>
            <Link href="/book" className="text-link">
              {ne ? "सुरु गरौं" : "Let’s get you started"} <Icon name="arrow" />
            </Link>
          </div>
          <div className="journey-steps">
            {journeySteps.map((step, index) => (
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
          <div className="section-heading">
            <span className="eyebrow">
              <span />
              {ne ? "तपाईंको मुस्कानको गन्तव्य" : "A PLACE FOR YOUR SMILE"}
            </span>
            <h2>
              {ne
                ? "उपचार सेवा, अब अझै नजिक।"
                : "Care, a little closer to home."}
            </h2>
            <p>
              {ne
                ? "बुटवल र पाल्पा तानसेनका हाम्रा शाखाहरू हेर्नुहोस्।"
                : "Explore our multi-branch network across Butwal and Palpa Tansen."}
            </p>
          </div>
          <Link className="text-link" href="/branches">
            {ne ? "शाखाहरू हेर्नुहोस्" : "Explore branches"} <Icon name="outward" />
          </Link>
        </div>
        <ClinicDirectory />
      </section>

      {/* Official Notice Board Section */}
      <PublicNoticeBoard />

      <section id="questions" className="section container faq-layout">
        <div className="section-heading">
          <span className="eyebrow">
            <span />
            {ne ? "स्पष्ट जानकारी" : "A LITTLE CLARITY"}
          </span>
          <h2>
            {ne ? "सामान्य प्रश्न र स्पष्ट उत्तरहरू" : "Good questions. Clear answers."}
          </h2>
          <p>
            {ne
              ? "क्लिनिक आउनुअघि जान्नुपर्ने केही महत्वपूर्ण कुराहरू।"
              : "A few things to know before your next visit."}
          </p>
        </div>
        <div className="faq-list">
          {activeFaqs.map((faq, index) => (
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

      <VisitCTAClient />
    </>
  );
}
