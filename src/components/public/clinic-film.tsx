"use client";

import { useEffect, useRef } from "react";

export function ClinicFilm() {
  const player = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = player.current;
    if (!video) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    function sync() {
      if (!video) return;
      if (!visible || document.hidden) video.pause();
      else if (!motion.matches && !video.ended)
        void video.play().catch(() => {});
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.intersectionRatio >= 0.5;
        sync();
      },
      { threshold: 0.5 },
    );
    observer.observe(video);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      video.pause();
    };
  }, []);
  return (
    <figure>
      <video
        ref={player}
        muted
        playsInline
        controls
        preload="metadata"
        aria-label="Ale Dental clinic video"
        poster="/brand/clinic-film-poster.jpg"
        src="/brand/clinic-film.mp4"
      />
      <figcaption>
        <a
          className="text-link"
          href="https://www.facebook.com/reel/1054219119461454"
          target="_blank"
          rel="noreferrer"
        >
          Watch the Facebook reel ↗
        </a>
      </figcaption>
    </figure>
  );
}
