"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Compass, LocateFixed, MapPin, Minus, Navigation, Phone, Plus, Search, X } from "lucide-react";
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
  labelSide?: "top" | "bottom" | "left" | "right";
};

const BRANCH_PINS: BranchPin[] = [
  {
    id: "butwal-head",
    name: "Ale Dental Clinic · Butwal Head Office",
    shortLabel: "Butwal Head Office",
    city: "Butwal, Rupandehi",
    address: "Butwal-04, Hospital Line, Rupandehi",
    lat: 27.6989,
    lng: 83.4658,
    url: "https://share.google/q64PYbNPIKo7BEAU2",
    isHead: true,
    labelSide: "right",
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
    lat: 27.6845,
    lng: 83.4585,
    url: "https://share.google/q64PYbNPIKo7BEAU2",
    labelSide: "left",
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
    labelSide: "right",
    phones: [{ label: "Ale Dental Clinic", number: "075-520373" }],
  },
  {
    id: "tansen-bhupu",
    name: "Bhupu Sainik Dental · Tansen",
    shortLabel: "Bhupu Sainik (Tansen)",
    city: "Tansen, Palpa",
    address: "Tansen-04, Palpa (Bhupu Sainik / ECHS)",
    lat: 27.8585,
    lng: 83.5395,
    url: "https://maps.app.goo.gl/4GhA2nhegUoAZbfC9",
    labelSide: "left",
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
const DEFAULT_CENTER = { lat: 27.782, lng: 83.505 };
const DEFAULT_ZOOM = 10;

function latLngToWorldPx(lat: number, lng: number, zoom: number) {
  const scale = TILE_SIZE * 2 ** zoom;
  const x = ((lng + 180) / 360) * scale;
  const sinLat = Math.sin((lat * Math.PI) / 180);
  const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function worldPxToLatLng(x: number, y: number, zoom: number) {
  const scale = TILE_SIZE * 2 ** zoom;
  const lng = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat, lng };
}

export function ClinicDirectory() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [zoom, setZoom] = useState<number>(DEFAULT_ZOOM);
  const [center, setCenter] = useState<{ lat: number; lng: number }>(DEFAULT_CENTER);

  const dragRef = useRef<{ startX: number; startY: number; startCenter: { lat: number; lng: number } } | null>(null);

  const activeId = hoveredId ?? selectedId;
  const activeBranch = useMemo(
    () => BRANCH_PINS.find((b) => b.id === activeId) ?? null,
    [activeId]
  );

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return BRANCH_PINS.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.city.toLowerCase().includes(q) ||
        b.address.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  function focusBranch(branch: BranchPin) {
    setSelectedId(branch.id);
    setCenter({ lat: branch.lat, lng: branch.lng });
    setZoom(14);
    setSearchQuery("");
  }

  function resetAll() {
    setSelectedId(null);
    setHoveredId(null);
    setCenter(DEFAULT_CENTER);
    setZoom(DEFAULT_ZOOM);
    setSearchQuery("");
  }

  const viewportWidth = 1040;
  const viewportHeight = 440;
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
      {/* Single Interactive Map Card */}
      <div className="unified-map-card">
        <div
          className="unified-map-viewport"
          role="region"
          aria-label="Interactive map showing all Ale Dental branches"
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest("button, a, input, .unified-map-search-box, .unified-map-popup")) {
              return;
            }
            dragRef.current = { startX: e.clientX, startY: e.clientY, startCenter: center };
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!dragRef.current) return;
            const dx = e.clientX - dragRef.current.startX;
            const dy = e.clientY - dragRef.current.startY;
            const startPx = latLngToWorldPx(
              dragRef.current.startCenter.lat,
              dragRef.current.startCenter.lng,
              zoom
            );
            setCenter(worldPxToLatLng(startPx.x - dx, startPx.y - dy, zoom));
          }}
          onPointerUp={() => {
            dragRef.current = null;
          }}
          onPointerCancel={() => {
            dragRef.current = null;
          }}
        >
          {/* ArcGIS World Street Map Tiles (no API key or Referer blocking) */}
          <div className="unified-map-tiles" aria-hidden="true">
            {tiles.map((tile) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={tile.key}
                src={`https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${zoom}/${tile.y}/${tile.x}`}
                alt=""
                draggable={false}
                style={{
                  left: `${(tile.left / viewportWidth) * 100}%`,
                  top: `${(tile.top / viewportHeight) * 100}%`,
                  width: `${(TILE_SIZE / viewportWidth) * 100}%`,
                  height: `${(TILE_SIZE / viewportHeight) * 100}%`,
                }}
              />
            ))}
          </div>

          {/* Floating Search Bar (Top Left, matching reference) */}
          <div className="unified-map-search-box">
            <div className="unified-search-input-row">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search branch..."
                aria-label="Search clinic branch on map"
              />
              <Search size={16} className="unified-search-icon" aria-hidden="true" />
              <button
                type="button"
                className="unified-locate-btn"
                onClick={resetAll}
                title="Show all branches"
                aria-label="Show all branches"
              >
                <LocateFixed size={16} />
              </button>
            </div>

            {searchMatches.length > 0 && (
              <ul className="unified-search-results" role="listbox">
                {searchMatches.map((b) => (
                  <li key={b.id}>
                    <button type="button" onClick={() => focusBranch(b)}>
                      <MapPin size={14} />
                      <span>
                        <strong>{b.shortLabel}</strong>
                        <small>{b.address}</small>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Branch Quick Chips (Top Center/Right) */}
          <div className="unified-map-quick-chips" role="tablist" aria-label="Quick branch focus">
            <button
              type="button"
              role="tab"
              aria-selected={selectedId === null}
              className={`unified-quick-chip ${selectedId === null ? "is-active" : ""}`}
              onClick={resetAll}
            >
              All ({BRANCH_PINS.length})
            </button>
            {BRANCH_PINS.map((branch) => (
              <button
                key={branch.id}
                type="button"
                role="tab"
                aria-selected={selectedId === branch.id}
                className={`unified-quick-chip ${selectedId === branch.id ? "is-active" : ""}`}
                onClick={() => focusBranch(branch)}
              >
                {branch.shortLabel}
              </button>
            ))}
          </div>

          {/* Floating & Popping Branch Pins */}
          <div className="unified-map-pins">
            {BRANCH_PINS.map((branch, idx) => {
              const px = latLngToWorldPx(branch.lat, branch.lng, zoom);
              const leftPct = ((px.x - originX) / viewportWidth) * 100;
              const topPct = ((px.y - originY) / viewportHeight) * 100;
              if (leftPct < -8 || leftPct > 108 || topPct < -8 || topPct > 108) return null;
              const isActive = activeId === branch.id;
              return (
                <button
                  key={branch.id}
                  type="button"
                  onClick={() => focusBranch(branch)}
                  onMouseEnter={() => setHoveredId(branch.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onFocus={() => setHoveredId(branch.id)}
                  onBlur={() => setHoveredId(null)}
                  className={`unified-map-pin ${isActive ? "is-selected" : ""} label-${branch.labelSide ?? "right"}`}
                  style={{
                    left: `${leftPct}%`,
                    top: `${topPct}%`,
                    animationDelay: `${idx * 0.35}s`,
                  }}
                  aria-label={`Point to ${branch.name}`}
                >
                  <span className="unified-pin-pulse" aria-hidden="true" />
                  <span className="unified-pin-marker" aria-hidden="true">
                    <svg viewBox="0 0 32 42" width="32" height="42" fill="none">
                      <path
                        d="M16 1C7.716 1 1 7.716 1 16c0 10.5 15 25 15 25s15-14.5 15-25C31 7.716 24.284 1 16 1z"
                        fill={isActive ? "#f58220" : "#e11d48"}
                        stroke="#ffffff"
                        strokeWidth="2.5"
                      />
                      <circle cx="16" cy="15.5" r="5.5" fill="#ffffff" />
                    </svg>
                  </span>
                  <span className="unified-pin-label">{branch.shortLabel}</span>
                </button>
              );
            })}
          </div>

          {/* Floating Pop-Up Location Card on Hover or Click */}
          {activeBranch && (
            <div
              className="unified-map-popup"
              role="dialog"
              aria-label={activeBranch.name}
              onMouseEnter={() => setHoveredId(activeBranch.id)}
              onMouseLeave={() => setHoveredId(null)}
            >
              <div className="unified-popup-head">
                <div>
                  <span className="unified-popup-city">{activeBranch.city}</span>
                  <h4>{activeBranch.name}</h4>
                  <p>{activeBranch.address}</p>
                </div>
                <button
                  type="button"
                  onClick={resetAll}
                  className="unified-popup-close"
                  aria-label="Reset map view"
                >
                  <X size={14} />
                </button>
              </div>
              <div className="unified-popup-phones">
                {activeBranch.phones.map((p) => (
                  <a key={p.number} href={"tel:+977" + p.number.slice(1).replace("-", "")}>
                    <Phone size={13} />
                    <span>
                      {p.label}: {p.number}
                    </span>
                  </a>
                ))}
              </div>
              <div className="unified-popup-actions">
                <a href={activeBranch.url} target="_blank" rel="noreferrer" className="unified-popup-gmap">
                  <Navigation size={14} />
                  <span>Google Maps ↗</span>
                </a>
                <Link href="/book" className="unified-popup-book">
                  Book Visit
                </Link>
              </div>
            </div>
          )}

          {/* Bottom-Right Zoom Controls (matching reference) */}
          <div className="unified-map-zoom-stack" aria-label="Map zoom controls">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(16, z + 1))}
              aria-label="Zoom in"
              title="Zoom in"
            >
              <Plus size={18} />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(9, z - 1))}
              aria-label="Zoom out"
              title="Zoom out"
            >
              <Minus size={18} />
            </button>
            <button
              type="button"
              onClick={resetAll}
              aria-label="Fit all branches"
              title="Fit all branches"
            >
              <Compass size={17} />
            </button>
          </div>

          <div className="unified-map-attribution">
            © Esri · OpenStreetMap contributors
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
