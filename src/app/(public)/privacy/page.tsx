import type { Metadata } from "next";
import { PageIntro } from "@/components/ui/public-sections";
export const metadata: Metadata = { title: "About your data" };

export default function PrivacyPage() {
  return (
    <>
      <PageIntro
        eyebrow="ABOUT THIS PREVIEW"
        title="Sample details only, please."
      >
        This is a development preview, not a live clinic service.
      </PageIntro>
      <article className="container prose section-after-intro">
        <h2>What happens to the form?</h2>
        <p>
          The appointment form uses temporary browser memory. It does not send
          an appointment request, save to a database, or contact the clinic.
          Reloading the page clears the form and demo receipt.
        </p>
        <h2>What should I enter?</h2>
        <p>
          Use fictional details to explore the experience. Do not enter real
          patient information, passwords, medical records, or private documents.
        </p>
        <h2>Before the service launches</h2>
        <p>
          The clinic’s actual privacy notice, contact details, consent wording,
          retention rules, and account protections must be completed before real
          information is collected. This page explains the prototype; it is not
          the final privacy policy.
        </p>
      </article>
    </>
  );
}
