import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { services } from "@/data/fixtures/public";
import { prisma } from "@/server/db/prisma";
import { VisitCTAClient } from "@/components/public/visit-cta-client";

export function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="section-heading">
      <span className="eyebrow">
        <span />
        {eyebrow}
      </span>
      <h2>{title}</h2>
      {description && <p>{description}</p>}
    </div>
  );
}

export function ServiceCards({ full = false }: { full?: boolean }) {
  return (
    <div className="services-grid">
      {(full ? services : services.slice(0, 3)).map((service, index) => (
        <article className="service-card" id={service.id} key={service.id}>
          <div className="service-card-top">
            <span className={`service-icon service-icon-${index % 3}`}>
              <Icon name={service.icon} size={29} />
            </span>
            <span className="service-number">0{index + 1}</span>
          </div>
          <span className="overline">{service.category}</span>
          <h3>{service.name}</h3>
          <p>{full ? service.detail : service.description}</p>
          <Link
            href={
              full ? `/book?service=${service.id}` : `/services#${service.id}`
            }
            className="text-link"
          >
            {full ? "Request a consultation" : "Explore this service"}
            <Icon name="outward" size={18} />
          </Link>
        </article>
      ))}
    </div>
  );
}

export async function BranchCards() {
  let branches;
  try { branches = await prisma.branch.findMany({ where: { active: true, publicListed: true }, select: { id: true, name: true, district: true, isHead: true }, orderBy: { code: "asc" } }); }
  catch { return <p role="status">Online branch booking is temporarily unavailable. Please call your clinic to arrange a visit.</p>; }
  return (
    <div className="branch-grid">
      {branches.map((branch) => (
        <article className="branch-card" key={branch.id}>
          <div className="branch-content">
            <div>
              <span className="overline">
                {branch.district}{branch.isHead ? " · HEAD BRANCH" : ""}
              </span>
              <h3>{branch.name}</h3>
            </div>
            <Link
              href={`/book?branch=${branch.id}`}
              className="round-link"
              aria-label={`Request a visit at ${branch.name}`}
            >
              <Icon name="outward" />
            </Link>
          </div>
        </article>
      ))}
    </div>
  );
}

export function VisitCTA() {
  return <VisitCTAClient />;
}

export function PageIntro({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="page-intro container">
      <span className="eyebrow">
        <span />
        {eyebrow}
      </span>
      <h1>{title}</h1>
      <p>{children}</p>
    </section>
  );
}
