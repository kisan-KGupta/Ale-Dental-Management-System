import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { PageIntro } from "@/components/ui/public-sections";
export const metadata: Metadata = { title: "Contact" };

export default function ContactPage() {
  return (
    <>
      <PageIntro eyebrow="LET’S CONNECT" title="Your next step, made simpler.">
        Plan a visit or explore a branch. We’re building a clearer way to get in
        touch.
      </PageIntro>
      <section className="container contact-grid section-after-intro">
        <article className="contact-card">
          <span className="service-icon">
            <Icon name="calendar" size={28} />
          </span>
          <h2>Thinking about a visit?</h2>
          <p>
            Try the appointment-request experience. Choose a service, a branch,
            and your preferred date.
          </p>
          <Link className="button" href="/book">
            Request a visit <Icon name="outward" />
          </Link>
        </article>
        <article className="contact-card">
          <span className="service-icon service-icon-1">
            <Icon name="pin" size={28} />
          </span>
          <h2>Find a branch</h2>
          <p>
            Explore the branch directory preview. Verified contact details and
            visiting hours will be added before launch.
          </p>
          <Link className="button button-outline" href="/branches">
            Explore branches <Icon name="outward" />
          </Link>
        </article>
        <div className="preview-notice contact-notice">
          This preview does not receive messages or appointment requests.
          Official phone numbers, email addresses, and urgent-care contact
          instructions are awaiting clinic confirmation.
        </div>
      </section>
    </>
  );
}
