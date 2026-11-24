"use client";

import Link from "next/link";
import {
  Sparkles,
  Camera,
  Cpu,
  Smile,
  Clock,
  MapPin,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import "./cerec-technology-section.css";

export function CeRecTechnologySection() {
  return (
    <section className="cerec-section" id="cerec-technology">
      <div className="cerec-container">
        <div className="cerec-grid">
          {/* Left Column: Story & Details */}
          <div className="cerec-content">
            <div className="cerec-badge">
              <span className="cerec-dot" />
              <span>Advanced Dental Technology</span>
            </div>

            <h2>
              CeRec CAD/CAM System: <span>Single-Visit Ceramic Restorations</span>
            </h2>

            <p className="cerec-lead">
              Ale Dental integrates cutting-edge CeRec (Chairside Economical Restoration of
              Esthetic Ceramics) technology — allowing custom porcelain crowns, inlays, onlays,
              and veneers to be precisely designed and milled chairside during a single appointment.
            </p>

            <div className="cerec-location-highlight">
              <div className="cerec-location-icon">
                <MapPin size={20} />
              </div>
              <div className="cerec-location-text">
                <strong>Available at Ale Dental — Butwal Head Clinic</strong>
                <span>Serving patients across Butwal and the wider Lumbini Province</span>
              </div>
            </div>

            <div className="cerec-cta-group">
              <Link href="/book" className="cerec-btn-primary">
                <span>Book CeRec Consultation</span>
                <ArrowRight size={16} />
              </Link>
              <Link href="/contact" className="cerec-btn-secondary">
                <span>Contact Ale Dental</span>
              </Link>
            </div>
          </div>

          {/* Right Column: Key Benefits Cards */}
          <div className="cerec-cards">
            <div className="cerec-card">
              <div className="cerec-card-icon">
                <Camera size={22} />
              </div>
              <h4>3D Optical Scans</h4>
              <p>
                Comfortable digital scanning replaces conventional gooey impression trays. Quick,
                gentle, and highly accurate.
              </p>
            </div>

            <div className="cerec-card">
              <div className="cerec-card-icon">
                <Clock size={22} />
              </div>
              <h4>Same-Day Completion</h4>
              <p>
                Restorations are fabricated right in our clinic. Walk away with your permanent crown
                in one visit without temporary caps.
              </p>
            </div>

            <div className="cerec-card">
              <div className="cerec-card-icon">
                <Cpu size={22} />
              </div>
              <h4>Precision Computer Milling</h4>
              <p>
                Diamond-coated milling units sculpt solid ceramic blocks to match your natural tooth
                geometry with micron-level precision.
              </p>
            </div>

            <div className="cerec-card">
              <div className="cerec-card-icon">
                <Smile size={22} />
              </div>
              <h4>Natural Tooth Aesthetics</h4>
              <p>
                High-grade biocompatible ceramic closely replicates natural enamel translucency,
                shade, and structural durability.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
