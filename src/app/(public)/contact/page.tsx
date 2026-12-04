import { ClinicDirectory } from "@/components/public/clinic-directory";
import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { PageIntro } from "@/components/ui/public-sections";
export const metadata: Metadata = { title: "Contact" };

export default function ContactPage() {
  return (
    <>
      <PageIntro eyebrow="CONTACT" title="Call your clinic">Find phone numbers and directions for our Butwal and Tansen clinics.</PageIntro>
      <section className="container section-after-intro">
        <ClinicDirectory />
        <Link className="button" href="/book">Request a visit <Icon name="outward" /></Link>
      </section>
    </>
  );
}
