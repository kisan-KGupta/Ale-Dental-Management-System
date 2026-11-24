"use client";

import Image from "next/image";
import Link from "next/link";
import { type ReactNode } from "react";
import { Icon } from "@/components/ui/icon";

export function HeroSection({ children }: { children: ReactNode }) {
  return (
    <section className="hero-section">
      <svg
        className="hero-wave-field"
        viewBox="0 0 1400 700"
        preserveAspectRatio="none"
        fill="none"
        aria-hidden="true"
      >
        <g className="hero-wave-ribbon">
          {Array.from({ length: 17 }, (_, i) => (
            <path
              key={i}
              d={`M-140 ${240 + i * 7} C 240 ${50 + i * 10}, 370 ${140 + i * 2}, 620 ${330 + i * 5} S 1090 ${130 + i * 11}, 1540 ${290 + i * 7}`}
              stroke={i === 8 ? "#F58220" : "#24358B"}
              strokeOpacity={i === 8 ? ".3" : ".13"}
              strokeWidth="1.2"
            />
          ))}
        </g>
        <g className="hero-wave-echo">
          {Array.from({ length: 9 }, (_, i) => (
            <path
              key={i}
              d={`M-140 ${460 + i * 8} C 240 ${250 + i * 8}, 650 ${610 - i * 6}, 960 ${340 + i * 9} S 1310 ${210 + i * 10}, 1540 ${400 + i * 8}`}
              stroke="#6179AE"
              strokeOpacity=".11"
            />
          ))}
        </g>
      </svg>
      <div className="hero container">
        {children}
        <div className="hero-visual hero-cerec-scene">
          <div className="hero-cerec-card">
            <div className="hero-cerec-media">
              <Image
                src="/brand/cerec-hero.jpg"
                alt="CEREC digital CAD/CAM restorative dentistry workflow at Ale Dental"
                width={800}
                height={520}
                sizes="(max-width: 760px) 100vw, 560px"
                loading="eager"
                className="hero-cerec-image"
                draggable={false}
              />
              <div className="hero-cerec-media-overlay" />
              <div className="hero-cerec-live-pill">
                <span className="live-pill-dot" />
                <span>CEREC CAD/CAM SYSTEM · BUTWAL</span>
              </div>
            </div>

            <div className="hero-cerec-info">
              <div className="hero-cerec-head">
                <div>
                  <span className="hero-cerec-kicker">DIGITAL CHAIRSIDE WORKFLOW</span>
                  <h3 className="hero-cerec-title">Same-Day Ceramic Restorations</h3>
                </div>
                <span className="hero-cerec-badge">Single Visit</span>
              </div>

              <div className="hero-cerec-steps">
                <div className="cerec-step-item">
                  <span className="step-num">01</span>
                  <div className="step-content">
                    <strong>3D Optical Scan</strong>
                    <small>High-precision digital impressions without messy trays</small>
                  </div>
                </div>
                <div className="cerec-step-item">
                  <span className="step-num">02</span>
                  <div className="step-content">
                    <strong>CAD/CAM 3D Design</strong>
                    <small>Custom crown & veneer planning on high-def monitor</small>
                  </div>
                </div>
                <div className="cerec-step-item">
                  <span className="step-num">03</span>
                  <div className="step-content">
                    <strong>Chairside Milling</strong>
                    <small>Permanent biocompatible ceramic placed in 1 visit</small>
                  </div>
                </div>
              </div>

              <div className="hero-cerec-footer">
                <div className="hero-cerec-meta">
                  <span className="cerec-location-dot" />
                  <span>Available at Ale Dental Butwal Head Office</span>
                </div>
                <a
                  href="#cerec-technology"
                  className="hero-cerec-link"
                  aria-label="Explore CEREC technology details"
                >
                  <span>Explore Workflow</span>
                  <Icon name="arrow" size={16} />
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
