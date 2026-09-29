import type { Metadata } from "next";
import {
  BranchCards,
  PageIntro,
  VisitCTA,
} from "@/components/ui/public-sections";
export const metadata: Metadata = { title: "Our branches" };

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
          Preview locations only. The final branch directory, contact numbers,
          addresses, and hours are awaiting confirmation. These maps are
          decorative.
        </div>
        <BranchCards />
      </section>
      <VisitCTA />
    </>
  );
}
