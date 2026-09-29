import type { Metadata } from "next";
import { Icon } from "@/components/ui/icon";
import { PageIntro, VisitCTA } from "@/components/ui/public-sections";
export const metadata: Metadata = { title: "About us" };

export default function AboutPage() {
  return (
    <>
      <PageIntro
        eyebrow="ABOUT ALE DENTAL"
        title="A more connected way to care."
      >
        We’re shaping an experience that makes it easier to find a branch, plan
        a visit, and continue your patient journey.
      </PageIntro>
      <section className="container section-after-intro">
        <div className="about-statement">
          <span className="statement-mark" aria-hidden="true">
            ✳
          </span>
          <h2>
            Behind every smile,
            <br />
            there’s a person.
          </h2>
          <p>
            The new Ale Dental website is designed around that simple idea:
            clear information, practical next steps, and room for your
            questions.
          </p>
        </div>
        <div className="values-grid">
          {[
            {
              icon: "heart" as const,
              title: "Start with a conversation",
              text: "Understand the next step before choosing a treatment.",
            },
            {
              icon: "pin" as const,
              title: "Keep care connected",
              text: "One patient identity, with each branch supporting its part of your journey.",
            },
            {
              icon: "smile" as const,
              title: "Make space for questions",
              text: "A visit should begin with knowing what to expect.",
            },
          ].map((value) => (
            <article key={value.title}>
              <Icon name={value.icon} size={29} />
              <h3>{value.title}</h3>
              <p>{value.text}</p>
            </article>
          ))}
        </div>
        <p className="draft-caption">
          Preview editorial direction. Clinic history, team profiles, and final
          public copy will be added after approval.
        </p>
      </section>
      <VisitCTA />
    </>
  );
}
