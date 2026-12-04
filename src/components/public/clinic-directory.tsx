import "./clinic-directory.css";

const locations = [
  {
    city: "Butwal",
    address: "Butwal-04, Hospital Line, Rupandehi",
    query: "Ale Dental Clinic, Hospital Line, Butwal, Nepal",
    url: "https://share.google/q64PYbNPIKo7BEAU2",
    link: "View Ale Dental on Google",
    contacts: [
      { name: "Head Office", phones: ["071-591670"] },
      { name: "Ale Dental Clinic", phones: ["071-539669", "071-539557"] },
      { name: "Bhupu Sainik Dental", phones: ["071-591256"] },
    ],
  },
  {
    city: "Tansen",
    address: "Tansen-04, Hulak Chowk, Palpa",
    query: "27.866434,83.545865",
    url: "https://maps.app.goo.gl/4GhA2nhegUoAZbfC9",
    link: "Open Tansen pin in Google Maps",
    contacts: [
      { name: "Ale Dental Clinic", phones: ["075-520373"] },
      { name: "Bhupu Sainik Dental", phones: ["075-390373"] },
    ],
  },
];

export function ClinicDirectory() {
  return (
    <div className="clinic-directory">
      {locations.map((location) => (
        <article key={location.city}>
          <div className="clinic-map">
            <iframe
              title={location.city + " clinic map"}
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              src={
                "https://maps.google.com/maps?q=" +
                encodeURIComponent(location.query) +
                "&z=16&output=embed"
              }
            />
          </div>
          <div className="clinic-address">
            <h3>{location.city}</h3>
            <p>{location.address}</p>
            <a
              className="text-link"
              href={location.url}
              target="_blank"
              rel="noreferrer"
            >
              {location.link} ↗
            </a>
            <dl>
              {location.contacts.map((contact) => (
                <div key={contact.name}>
                  <dt>{contact.name}</dt>
                  <dd>
                    {contact.phones.map((phone) => (
                      <a
                        key={phone}
                        href={"tel:+977" + phone.slice(1).replace("-", "")}
                      >
                        {phone}
                      </a>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </article>
      ))}
    </div>
  );
}

export function WelfareServices() {
  return (
    <section className="welfare-services">
      <h2>British Welfare &amp; ECHS dental services</h2>
      <p>
        Bhupu Sainik Dental provides ECHS dental services and coordinates dental
        visits with British Welfare and the Nepal Army. Call the team in Butwal
        or Tansen to ask about a referral or arrange a visit.
      </p>
      <div>
        <a href="tel:+97771591256">Butwal · 071-591256</a>
        <a href="tel:+97775390373">Tansen · 075-390373</a>
      </div>
      <p>
        Our multi-specialist services include single-day CEREC crowns, dental
        implants and oral surgery, root canal treatment, braces, cosmetic
        dentistry, teeth whitening and children’s dental care.
      </p>
    </section>
  );
}
