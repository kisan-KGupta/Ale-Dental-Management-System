"use client";

import Link from "next/link";
import {
  Camera,
  Cpu,
  Smile,
  Clock,
  MapPin,
  ArrowRight,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n/language-context";
import "./cerec-technology-section.css";

export function CeRecTechnologySection() {
  const { language } = useLanguage();
  const ne = language === "ne";

  return (
    <section className="cerec-section" id="cerec-technology">
      <div className="cerec-container">
        <div className="cerec-grid">
          {/* Left Column: Story & Details */}
          <div className="cerec-content">
            <div className="cerec-badge">
              <span className="cerec-dot" />
              <span>{ne ? "अत्याधुनिक दन्त प्रविधि" : "Advanced Dental Technology"}</span>
            </div>

            <h2>
              {ne ? (
                <>
                  CeRec CAD/CAM प्रणाली: <span>एकै दिनमा सिरामिक रेस्टोरेसन</span>
                </>
              ) : (
                <>
                  CeRec CAD/CAM System: <span>Single-Visit Ceramic Restorations</span>
                </>
              )}
            </h2>

            <p className="cerec-lead">
              {ne
                ? "आले डेण्टलमा अत्याधुनिक CeRec डिजिटल प्रविधि उपलब्ध छ—जसले एकै दिनको अपोइन्टमेन्टमा कस्टम पोर्सिलेन क्राउन, इन्ले, अनले र भिनियरहरू सटीक रूपमा तयार पार्न मद्दत गर्दछ।"
                : "Ale Dental integrates cutting-edge CeRec (Chairside Economical Restoration of Esthetic Ceramics) technology — allowing custom porcelain crowns, inlays, onlays, and veneers to be precisely designed and milled chairside during a single appointment."}
            </p>

            <div className="cerec-location-highlight">
              <div className="cerec-location-icon">
                <MapPin size={20} />
              </div>
              <div className="cerec-location-text">
                <strong>
                  {ne
                    ? "आले डेण्टल — बुटवल मुख्य क्लिनिकमा उपलब्ध"
                    : "Available at Ale Dental — Butwal Head Clinic"}
                </strong>
                <span>
                  {ne
                    ? "बुटवल तथा सम्पूर्ण लुम्बिनी प्रदेशका बिरामीहरूको सेवामा"
                    : "Serving patients across Butwal and the wider Lumbini Province"}
                </span>
              </div>
            </div>

            <div className="cerec-cta-group">
              <Link href="/book" className="cerec-btn-primary">
                <span>{ne ? "CeRec परामर्श बुक गर्नुहोस्" : "Book CeRec Consultation"}</span>
                <ArrowRight size={16} />
              </Link>
              <Link href="/contact" className="cerec-btn-secondary">
                <span>{ne ? "आले डेण्टलमा सम्पर्क" : "Contact Ale Dental"}</span>
              </Link>
            </div>
          </div>

          {/* Right Column: Key Benefits Cards */}
          <div className="cerec-cards">
            <div className="cerec-card">
              <div className="cerec-card-icon">
                <Camera size={22} />
              </div>
              <h4>{ne ? "थ्रीडी (3D) डिजिटल स्क्यान" : "3D Optical Scans"}</h4>
              <p>
                {ne
                  ? "परम्परागत असहज छाप लिने प्रक्रियाको सट्टा छिटो, सहज र अत्यन्त सटीक डिजिटल स्क्यानिङ।"
                  : "Comfortable digital scanning replaces conventional gooey impression trays. Quick, gentle, and highly accurate."}
              </p>
            </div>

            <div className="cerec-card">
              <div className="cerec-card-icon">
                <Clock size={22} />
              </div>
              <h4>{ne ? "एकै दिनमा सम्पन्न" : "Same-Day Completion"}</h4>
              <p>
                {ne
                  ? "अस्थायी क्याप बिना नै एकै भेटमा क्लिनिकभित्रै स्थायी क्राउन तयार पारी लगाइन्छ।"
                  : "Restorations are fabricated right in our clinic. Walk away with your permanent crown in one visit without temporary caps."}
              </p>
            </div>

            <div className="cerec-card">
              <div className="cerec-card-icon">
                <Cpu size={22} />
              </div>
              <h4>{ne ? "सटीक कम्प्युटर मिलिङ" : "Precision Computer Milling"}</h4>
              <p>
                {ne
                  ? "डायमण्ड-कोटेड मिलिङ मेसिनले प्राकृतिक दाँतको आकारसँग मिल्ने गरी सिरामिक ब्लक तयार पार्दछ।"
                  : "Diamond-coated milling units sculpt solid ceramic blocks to match your natural tooth geometry with micron-level precision."}
              </p>
            </div>

            <div className="cerec-card">
              <div className="cerec-card-icon">
                <Smile size={22} />
              </div>
              <h4>{ne ? "प्राकृतिक दाँत जस्तै सुन्दरता" : "Natural Tooth Aesthetics"}</h4>
              <p>
                {ne
                  ? "उच्च गुणस्तरको बायोकम्प्याटिबल सिरामिकले प्राकृतिक दाँतको रङ, चमक र मजबुती प्रदान गर्दछ।"
                  : "High-grade biocompatible ceramic closely replicates natural enamel translucency, shade, and structural durability."}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
