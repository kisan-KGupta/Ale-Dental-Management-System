"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { MapPin, Minus, Navigation, Phone, Plus, RotateCcw } from "lucide-react";
import "./clinic-directory.css";

type BranchPin = {
  id: string;
  name: string;
  shortLabel: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  url: string;
  phones: { label: string; number: string }[];
  isHead?: boolean;
};

const BRANCH_PINS: BranchPin[] = [
  {
    id: "butwal-head",
    name: "Butwal Head Office · Ale Dental Clinic",
    shortLabel: "Butwal Head Office",
    city: "Butwal, Rupandehi",
    address: "Butwal-04, Hospital Line, Rupandehi",
    lat: 27.6989,
    lng: 83.4658,
    url: "https://share.google/q64PYbNPIKo7BEAU2",
    isHead: true,
    phones: [
      { label: "Head Office", number: "071-591670" },
      { label: "Ale Dental Clinic", number: "071-539669" },
      { label: "Clinic Desk", number: "071-539557" },
    ],
  },
  {
    id: "butwal-bhupu",
    name: "Bhupu Sainik Dental · Butwal",
    shortLabel: "Bhupu Sainik (Butwal)",
    city: "Butwal, Rupandehi",
    address: "Butwal, Rupandehi (Bhupu Sainik / ECHS)",
    lat: 27.6885,
    lng: 83.4622,
    url: "https://share.google/q64PYbNPIKo7BEAU2",
    phones: [{ label: "Bhupu Sainik Dental", number: "071-591256" }],
  },
  {
    id: "tansen-ale",
    name: "Ale Dental Clinic · Tansen",
    shortLabel: "Tansen (Palpa)",
    city: "Tansen, Palpa",
    address: "Tansen-04, Hulak Chowk, Palpa",
    lat: 27.866434,
    lng: 83.545865,
    url: "https://maps.app.goo.gl/4GhA2nhegUoAZbfC9",
    phones: [{ label: "Ale Dental Clinic", number: "075-520373" }],
  },
  {
    id: "tansen-bhupu",
    name: "Bhupu Sainik Dental · Tansen",
    shortLabel: "Bhupu Sainik (Tansen)",
    city: "Tansen, Palpa",
    address: "Tansen-04, Palpa (Bhupu Sainik / ECHS)",
    lat: 27.8625,
    lng: 83.5415,
    url: "https://maps.app.goo.gl/4GhA2nhegUoAZbfC9",
    phones: [{ label: "Bhupu Sainik Dental", number: "075-390373" }],
  },
];

const locations = [
  {
    city: "Butwal",
    address: "Butwal-04, Hospital Line, Rupandehi",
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
    url: "https://maps.app.goo.gl/4GhA2nhegUoAZbfC9",
    link: "Open Tansen pin in Google Maps",
    contacts: [
      { name: "Ale Dental Clinic", phones: ["075-520373"] },
      { name: "Bhupu Sainik Dental", phones: ["075-390373"] },
    ],
  },
];

const TILE_SIZE = 256;
const DEFAULT_CENTER = { lat: 27.78, lng: 83.505 };
const DEFAULT_ZOOM = 11;

function latLngToWorldPx(lat: number, lng: number, zoom: number) {
  const scale = TILE_SIZE * 2 ** zoom;
  const x = ((lng + 180) / 360) * scale;
  const sinLat = Math.sin((lat * Math.PI) / 180);
  const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

export function ClinicDirectory() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(DEFAULT_ZOOM);
  const [center, setCenter] = useState<{ lat: number; lng: number }>(DEFAULT_CENTER);

  const selectedBranch = useMemo(
    () => BRANCH_PINS.find((b) => b.id === selectedId) ?? null,
    [selectedId]
  );

  function focusBranch(branch: BranchPin) {
    setSelectedId(branch.id);
    setCenter({ lat: branch.lat, lng: branch.lng });
    setZoom(14);
  }

  function resetAll() {
    setSelectedId(null);
    setCenter(DEFAULT_CENTER);
    setZoom(DEFAULT_ZOOM);
  }

  const viewportWidth = 960;
  const viewportHeight = 420;
  const centerPx = latLngToWorldPx(center.lat, center.lng, zoom);
  const originX = centerPx.x - viewportWidth / 2;
  const originY = centerPx.y - viewportHeight / 2;

  const tileCount = 2 ** zoom;
  const minTileX = Math.floor(originX / TILE_SIZE);
  const maxTileX = Math.floor((originX + viewportWidth) / TILE_SIZE);
  const minTileY = Math.floor(originY / TILE_SIZE);
  const maxTileY = Math.floor((originY + viewportHeight) / TILE_SIZE);

  const tiles: { key: string; x: number; y: number; left: number; top: number }[] = [];
  for (let ty = minTileY; ty <= maxTileY; ty++) {
    if (ty < 0 || ty >= tileCount) continue;
    for (let tx = minTileX; tx <= maxTileX; tx++) {
      const wrappedX = ((tx % tileCount) + tileCount) % tileCount;
      tiles.push({
        key: `${zoom}-${tx}-${ty}`,
        x: wrappedX,
        y: ty,
        left: tx * TILE_SIZE - originX,
        top: ty * TILE_SIZE - originY,
      });
    }
  }

  return (
    <div className="clinic-directory-unified">
      {/* Single Map with All Branch Pins */}
      <div className="unified-map-card">
        <div className="unified-map-toolbar">
          <div className="unified-map-pills" role="tablist" aria-label="Select clinic branch on map">
            <button
              type="button"
              role="tab"
              aria-selected={selectedId === null}
              className={`unified-map-pill ${selectedId === null ? "is-active" : ""}`}
              onClick={resetAll}
            >
              All Branches ({BRANCH_PINS.length})
            </button>
            {BRANCH_PINS.map((branch) => (
              <button
                key={branch.id}
                type="button"
                role="tab"
                aria-selected={selectedId === branch.id}
                className={`unified-map-pill ${selectedId === branch.id ? "is-active" : ""}`}
                onClick={() => focusBranch(branch)}
              >
                {branch.shortLabel}
              </button>
            ))}
          </div>

          <div className="unified-map-controls" aria-label="Map zoom controls">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(16, z + 1))}
              aria-label="Zoom in"
              title="Zoom in"
            >
              <Plus size={16} />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(9, z - 1))}
              aria-label="Zoom out"
              title="Zoom out"
            >
              <Minus size={16} />
            </button>
            <button
              type="button"
              onClick={resetAll}
              aria-label="Fit all branches"
              title="Show all branches"
            >
              <RotateCcw size={15} />
            </button>
          </div>
        </div>

        <div className="unified-map-viewport" role="region" aria-label="Interactive map showing all Ale Dental branches">
          <div className="unified-map-tiles" aria-hidden="true">
            {tiles.map((tile) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={tile.key}
                src={`https://tile.openstreetmap.org/${zoom}/${tile.x}/${tile.y}.png`}
                alt=""
                loading="lazy"
                style={{
                  left: `${(tile.left / viewportWidth) * 100}%`,
                  top: `${(tile.top / viewportHeight) * 100}%`,
                  width: `${(TILE_SIZE / viewportWidth) * 100}%`,
                  height: `${(TILE_SIZE / viewportHeight) * 100}%`,
                }}
              />
            ))}
          </div>

          {/* All Branch Pins */}
          <div className="unified-map-pins">
            {BRANCH_PINS.map((branch) => {
              const px = latLngToWorldPx(branch.lat, branch.lng, zoom);
              const leftPct = ((px.x - originX) / viewportWidth) * 100;
              const topPct = ((px.y - originY) / viewportHeight) * 100;
              if (leftPct < -5 || leftPct > 105 || topPct < -5 || topPct > 105) return null;
              const isActive = selectedId === branch.id;
              return (
                <button
                  key={branch.id}
                  type="button"
                  onClick={() => focusBranch(branch)}
                  className={`unified-map-pin ${isActive ? "is-selected" : ""} ${branch.isHead ? "is-head" : ""}`}
                  style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                  aria-label={`Select ${branch.name}`}
                >
                  <span className="unified-pin-dot">
                    <MapPin size={16} />
                  </span>
                  <span className="unified-pin-label">{branch.shortLabel}</span>
                </button>
              );
            })}
          </div>

          {/* Selected Branch Popup Card */}
          {selectedBranch && (
            <div className="unified-map-popup" role="dialog" aria-label={selectedBranch.name}>
              <div className="unified-popup-head">
                <div>
                  <span className="unified-popup-city">{selectedBranch.city}</span>
                  <h4>{selectedBranch.name}</h4>
                  <p>{selectedBranch.address}</p>
                </div>
                <button type="button" onClick={resetAll} className="unified-popup-close" aria-label="Show all branches">
                  All
                </button>
              </div>
              <div className="unified-popup-phones">
                {selectedBranch.phones.map((p) => (
                  <a key={p.number} href={"tel:+977" + p.number.slice(1).replace("-", "")}>
                    <Phone size={13} />
                    <span>{p.label}: {p.number}</span>
                  </a>
                ))}
              </div>
              <div className="unified-popup-actions">
                <a href={selectedBranch.url} target="_blank" rel="noreferrer" className="unified-popup-gmap">
                  <Navigation size={14} />
                  <span>Directions ↗</span>
                </a>
                <Link href="/book" className="unified-popup-book">
                  Book Visit
                </Link>
              </div>
            </div>
          )}

          <div className="unified-map-attribution">
            © OpenStreetMap contributors
          </div>
        </div>
      </div>

      {/* Directory Contact Cards Below Map */}
      <div className="clinic-directory">
        {locations.map((location) => (
          <article key={location.city}>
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
