"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Icon } from "@/components/ui/icon";

/** Decorative motion only: pointer events never change application state. */
const motionQuery = "(prefers-reduced-motion: reduce)";
function subscribeMotion(callback: () => void) {
  const query = window.matchMedia(motionQuery);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

export function HeroSection({ children }: { children: ReactNode }) {
  const scene = useRef<HTMLDivElement>(null);
  const [motionMode, setMotionMode] = useState<"system" | "on" | "off">(
    "system",
  );
  const reducedMotion = useSyncExternalStore(
    subscribeMotion,
    () => window.matchMedia(motionQuery).matches,
    () => true,
  );
  const paused =
    motionMode === "off" || (motionMode === "system" && reducedMotion);

  useEffect(() => {
    const element = scene.current;
    const hero = element?.closest(".hero-section");
    if (!element || !hero) return;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    let frame = 0;
    const reset = () => {
      cancelAnimationFrame(frame);
      for (const property of [
        "--tooth-x",
        "--tooth-y",
        "--tooth-rx",
        "--tooth-ry",
      ])
        element.style.removeProperty(property);
    };
    const move = (event: Event) => {
      if (paused || !finePointer.matches) return;
      const pointer = event as PointerEvent;
      const bounds = hero.getBoundingClientRect();
      const x = Math.max(
        -1,
        Math.min(1, ((pointer.clientX - bounds.left) / bounds.width - 0.5) * 2),
      );
      const y = Math.max(
        -1,
        Math.min(1, ((pointer.clientY - bounds.top) / bounds.height - 0.5) * 2),
      );
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        element.style.setProperty("--tooth-x", `${x * 24}px`);
        element.style.setProperty("--tooth-y", `${y * 16}px`);
        element.style.setProperty("--tooth-rx", `${-y * 6}deg`);
        element.style.setProperty("--tooth-ry", `${x * 9}deg`);
      });
    };
    reset();
    hero.addEventListener("pointermove", move);
    hero.addEventListener("pointerleave", reset);
    finePointer.addEventListener("change", reset);
    return () => {
      reset();
      hero.removeEventListener("pointermove", move);
      hero.removeEventListener("pointerleave", reset);
      finePointer.removeEventListener("change", reset);
    };
  }, [paused]);

  return (
    <section
      className={`hero-section ${paused ? "motion-paused" : "motion-enabled"}`}
    >
      <svg
        className="hero-wave-field"
        viewBox="0 0 1400 700"
        preserveAspectRatio="none"
        fill="none"
        aria-hidden="true"
      >
        <g className="hero-wave-ribbon">
          {Array.from({ length: 17 }, (_, i) => (
            <path
              key={i}
              d={`M-140 ${240 + i * 7} C 240 ${50 + i * 10}, 370 ${140 + i * 2}, 620 ${330 + i * 5} S 1090 ${130 + i * 11}, 1540 ${290 + i * 7}`}
              stroke={i === 8 ? "#F58220" : "#24358B"}
              strokeOpacity={i === 8 ? ".3" : ".13"}
              strokeWidth="1.2"
            />
          ))}
        </g>
        <g className="hero-wave-echo">
          {Array.from({ length: 9 }, (_, i) => (
            <path
              key={i}
              d={`M-140 ${460 + i * 8} C 240 ${250 + i * 8}, 650 ${610 - i * 6}, 960 ${340 + i * 9} S 1310 ${210 + i * 10}, 1540 ${400 + i * 8}`}
              stroke="#6179AE"
              strokeOpacity=".11"
            />
          ))}
        </g>
      </svg>
      <div className="hero container">
        {children}
        <div ref={scene} className="hero-visual hero-tooth-scene">
          <div className="hero-scene-label">
            <span>ALE DENTAL</span>
            <span>CARE, CONNECTED.</span>
          </div>
          <div className="hero-tooth-position" aria-hidden="true">
            <div className="hero-tooth-float">
              <Image
                src="/illustrations/hero-molar.png"
                alt=""
                width={1280}
                height={1280}
                sizes="(max-width: 760px) 85vw, 480px"
                loading="eager"
                className="hero-molar-image"
                draggable={false}
              />
            </div>
          </div>
          <span className="hero-tooth-shadow" aria-hidden="true" />
          <div className="hero-scene-footer">
            <div>
              <span className="hero-scene-kicker">
                A LITTLE CARE. A BIG DIFFERENCE.
              </span>
              <p>Make time for your smile.</p>
            </div>
            <Link
              href="/book"
              className="hero-scene-link"
              aria-label="Request an appointment"
            >
              {" "}
              <Icon name="arrow" size={22} />
            </Link>
          </div>
          <button
            type="button"
            className="hero-motion-toggle"
            aria-pressed={!paused}
            onClick={() => setMotionMode(paused ? "on" : "off")}
          >
            {paused
              ? motionMode === "system"
                ? "Play tooth animation"
                : "Resume tooth animation"
              : "Pause tooth animation"}
          </button>
        </div>
      </div>
    </section>
  );
}
