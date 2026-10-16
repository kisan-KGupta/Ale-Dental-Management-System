import type { Metadata } from "next";
import {
  BranchCards,
  PageIntro,
  VisitCTA,
} from "@/components/ui/public-sections";
export const metadata: Metadata = { title: "Our branches" };
export const dynamic = "force-dynamic";

export default function BranchesPage() {
  return (
    <>
      <PageIntro
        eyebrow="OUR BRANCHES"
        title="Find your place. Bring your smile."
      >
        A connected clinic experience, with care at the branch you choose.
      </PageIntro>
      <section className="container section-after-intro">
        <div className="preview-notice">
          Three branches in Butwal and two in Palpa, coordinated by Butwal Head Branch.
          Exact addresses, contact numbers and hours are awaiting clinic confirmation. Maps are illustrative.
        </div>
        <BranchCards />
      </section>
      <VisitCTA />
    </>
  );
}
