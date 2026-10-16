import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { services } from "@/data/fixtures/public";
import { prisma } from "@/server/db/prisma";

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
  try { branches = await prisma.branch.findMany({ where: { active: true, publicListed: true }, select: { id: true, name: true, district: true, address: true, phone: true, isHead: true }, orderBy: { code: "asc" } }); }
  catch { return <p role="status">The branch directory is temporarily unavailable. Please try again later.</p>; }
  return (
    <div className="branch-grid">
      {branches.map((branch) => (
        <article className="branch-card" key={branch.id}>
          <div className="branch-map" aria-hidden="true">
            <div className="map-road road-one" />
            <div className="map-road road-two" />
            <div className="map-road road-three" />
            <div className="map-river" />
            <span className="map-marker">
              <Icon name="pin" size={24} />
            </span>
            <span className="map-label">{branch.name.toUpperCase()}</span>
            <span className="map-illustration-label">ILLUSTRATIVE MAP</span>
          </div>
          <div className="branch-content">
            <div>
              <span className="overline">
                {branch.district}{branch.isHead ? " · HEAD BRANCH" : ""}
              </span>
              <h3>{branch.name}</h3>
              <p>{branch.address || "Address and visiting hours to be confirmed."}</p>{branch.phone && <p>{branch.phone}</p>}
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
  return (
    <section className="container visit-cta">
      <div>
        <span className="eyebrow light">
          <span />
          LET’S TAKE THE FIRST STEP
        </span>
        <h2>
          Your next chapter
          <br />
          starts with a smile.
        </h2>
      </div>
      <div>
        <p>
          Choose a branch. Tell us what you need.
          <br />
          Take the next step at your own pace.
        </p>
        <Link href="/book" className="button button-white">
          Request a visit <Icon name="outward" />
        </Link>
      </div>
      <span className="cta-decoration" aria-hidden="true">
        ✳
      </span>
    </section>
  );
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
