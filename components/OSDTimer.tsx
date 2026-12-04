"use client";

import { useEffect, useState } from "react";

/** Zero-pads hours, minutes, and seconds to at least two digits. */
function formatElapsed(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

/**
 * Camcorder-style on-screen display: "REC ●" plus elapsed time since mount.
 * Prerenders 00:00:00 and starts counting after hydration. The dot blinks on a
 * 1s cycle (500ms visible, 500ms hidden) through the `.rec-dot-blink` CSS
 * class. That class is switched off by a `prefers-reduced-motion: reduce` media
 * query in globals.css, so the dot stays steady while the time keeps updating.
 * Using CSS here keeps the prerendered markup identical to the hydrated markup.
 */
export default function OSDTimer() {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    const startedAt = Date.now();
    // Poll more often than once per second so the display never skips or
    // repeats a whole second. React bails out when the value is unchanged,
    // so the visible time still updates once per second.
    const interval = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 250);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <div
      role="timer"
      aria-live="off"
      className="font-osd flex items-center gap-3 text-lg tracking-widest sm:text-xl"
    >
      <span className="text-blood-crimson">
        REC{" "}
        <span aria-hidden="true" className="rec-dot-blink">
          ●
        </span>
      </span>
      <span className="text-bone-white">{formatElapsed(elapsedSeconds)}</span>
    </div>
  );
}
