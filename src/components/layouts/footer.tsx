"use client";

import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { useLanguage } from "@/lib/i18n/language-context";

export function Footer() {
  const { language } = useLanguage();
  const ne = language === "ne";

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <Logo light />
            <p>
              {ne ? (
                <>
                  आजको सानो हेरचाह।
                  <br />
                  भोलिको उज्यालो मुस्कान।
                </>
              ) : (
                <>
                  A little care today.
                  <br />
                  More reasons to smile tomorrow.
                </>
              )}
            </p>
          </div>
          <div>
            <h3>{ne ? "अन्वेषण गर्नुहोस्" : "Explore"}</h3>
            <Link href="/services">{ne ? "हाम्रा सेवाहरू" : "Our services"}</Link>
            <Link href="/branches">{ne ? "हाम्रा शाखाहरू" : "Our branches"}</Link>
            <Link href="/about">{ne ? "आले डेण्टलको बारेमा" : "About Ale Dental"}</Link>
          </div>
          <div>
            <h3>{ne ? "तपाईंको आगामी भेट" : "Your next visit"}</h3>
            <Link href="/book">{ne ? "अपोइन्टमेन्ट अनुरोध गर्नुहोस्" : "Request an appointment"}</Link>
            <Link href="/contact">{ne ? "सम्पर्क गर्नुहोस्" : "Get in touch"}</Link>
            <Link href="/#questions">{ne ? "सामान्य प्रश्नहरू" : "Common questions"}</Link>
          </div>
          <div className="footer-note">
            <span className="overline">{ne ? "जोडिएको सेवाको लागि निर्मित" : "MADE FOR CONNECTED CARE"}</span>
            <p>
              {ne ? (
                <>
                  एउटै बिरामी यात्रा।
                  <br />
                  हरेक शाखामा।
                </>
              ) : (
                <>
                  One patient journey.
                  <br />
                  Across every branch.
                </>
              )}
            </p>
          </div>
        </div>
        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} {ne ? "आले डेण्टल क्लिनिक" : "Ale Dental"}
          </span>
          <span>
            {ne
              ? "अपोइन्टमेन्ट अनुरोधहरू क्लिनिक टिमद्वारा पुष्टि गरिन्छ।"
              : "Appointment requests are confirmed by our clinic team."}
          </span>
          <Link href="/privacy">{ne ? "तपाईंको डेटा र गोपनीयता" : "About your data"}</Link>
        </div>
      </div>
    </footer>
  );
}
