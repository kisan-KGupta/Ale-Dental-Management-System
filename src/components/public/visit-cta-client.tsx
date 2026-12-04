"use client";

import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { useLanguage } from "@/lib/i18n/language-context";

export function VisitCTAClient() {
  const { language } = useLanguage();
  const ne = language === "ne";

  return (
    <section className="container visit-cta">
      <div>
        <span className="eyebrow light">
          <span />
          {ne ? "पहिलो कदम चालौं" : "LET’S TAKE THE FIRST STEP"}
        </span>
        <h2>
          {ne ? (
            <>
              तपाईंको आगामी अध्याय
              <br />
              मुस्कानबाट सुरु हुन्छ।
            </>
          ) : (
            <>
              Your next chapter
              <br />
              starts with a smile.
            </>
          )}
        </h2>
      </div>
      <div>
        <p>
          {ne ? (
            <>
              शाखा छान्नुहोस्। तपाईंलाई के आवश्यक छ भन्नुहोस्।
              <br />
              आफ्नो सहज समयमा अर्को कदम चाल्नुहोस्।
            </>
          ) : (
            <>
              Choose a branch. Tell us what you need.
              <br />
              Take the next step at your own pace.
            </>
          )}
        </p>
        <Link href="/book" className="button button-white">
          {ne ? "अपोइन्टमेन्ट अनुरोध गर्नुहोस्" : "Request a visit"} <Icon name="outward" />
        </Link>
      </div>
      <span className="cta-decoration" aria-hidden="true">
        ✳
      </span>
    </section>
  );
}
