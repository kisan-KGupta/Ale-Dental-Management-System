import type { Metadata } from "next";
import {
  PageIntro,
  ServiceCards,
  VisitCTA,
} from "@/components/ui/public-sections";
export const metadata: Metadata = { title: "Our services" };

export default function ServicesPage() {
  return (
    <>
      <PageIntro eyebrow="OUR SERVICES" title="Care for every kind of smile.">
        Not sure where to begin? Start with a consultation. Your dentist will
        help you understand the next step.
      </PageIntro>
      <section className="container section-after-intro">
        <div className="preview-notice">
          Draft service catalogue. Services and branch availability need clinic
          confirmation before launch.
        </div>
        <ServiceCards full />
      </section>
      <VisitCTA />
    </>
  );
}
