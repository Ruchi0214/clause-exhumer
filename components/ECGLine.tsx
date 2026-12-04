"use client";

import { useSyncExternalStore } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { unresurrectedTrapCount, type ClauseList } from "@/lib/exhumer";

/** No external store to subscribe to; only the server/client snapshot split is used. */
function subscribeNoop(): () => void {
  return () => {};
}

const WIDTH = 600;
const HEIGHT = 80;

/**
 * Jagged, irregular waveform: uneven spacing and uneven spike heights.
 * Pure presentational geometry for the SVG path.
 */
const JAGGED_PATH =
  "M0 40 L34 40 L42 36 L50 40 L74 40 L82 50 L90 4 L100 78 L110 28 L118 40 " +
  "L170 40 L176 32 L184 40 L205 40 L211 54 L217 14 L227 70 L233 38 L240 40 " +
  "L262 40 L270 24 L278 40 L318 40 L326 52 L334 2 L346 76 L354 26 L362 40 " +
  "L400 40 L408 34 L416 40 L451 40 L457 56 L463 10 L471 72 L479 32 L486 40 " +
  "L520 40 L526 30 L534 40 L560 40 L568 48 L574 12 L582 66 L590 36 L600 40";

/** Steady waveform: the same beat repeated at an even 100px spacing. */
const STEADY_PATH = [0, 100, 200, 300, 400, 500]
  .map(
    (x) =>
      `${x === 0 ? "M" : "L"}${x} 40 L${x + 18} 40 L${x + 26} 34 L${x + 34} 40 ` +
      `L${x + 50} 40 L${x + 55} 46 L${x + 61} 12 L${x + 67} 62 L${x + 73} 40 ` +
      `L${x + 100} 40`,
  )
  .join(" ");

interface ECGLineProps {
  clauses: ClauseList;
}

/**
 * Heartbeat line. Jagged Blood Crimson "VITALS CRITICAL" while any trap is
 * still unresurrected; steady Electric Mint "VITALS STABLE" at zero. The state
 * is driven by the unresurrected-trap count, not by the rounded score.
 */
export default function ECGLine({ clauses }: ECGLineProps) {
  const reducedMotion = useReducedMotion();
  // False during prerender and hydration, true afterwards. The first client
  // render therefore matches the static HTML (a fully drawn path), and the
  // looping animation starts only after mount.
  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
  const animated = mounted && !reducedMotion;
  const critical = unresurrectedTrapCount(clauses) > 0;

  const label = critical ? "VITALS CRITICAL" : "VITALS STABLE";
  const stroke = critical ? "var(--blood-crimson)" : "var(--electric-mint)";
  const path = critical ? JAGGED_PATH : STEADY_PATH;

  return (
    <div
      role="img"
      aria-label={label}
      className="flex min-w-0 flex-1 flex-col gap-1"
    >
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-16 w-full"
      >
        {!animated ? (
          <path
            d={path}
            fill="none"
            stroke={stroke}
            strokeWidth={2}
            strokeLinejoin={critical ? "miter" : "round"}
          />
        ) : (
          <motion.path
            // Remount on state change so the new waveform starts drawing at once.
            key={critical ? "critical" : "stable"}
            d={path}
            fill="none"
            stroke={stroke}
            strokeWidth={2}
            strokeLinejoin={critical ? "miter" : "round"}
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{
              duration: critical ? 1.6 : 2.4,
              ease: "linear",
              repeat: Infinity,
              repeatType: "loop",
            }}
          />
        )}
      </svg>
      <span
        aria-hidden="true"
        className={`font-osd text-xs tracking-widest ${
          critical ? "text-blood-crimson" : "text-electric-mint"
        }`}
      >
        {label}
      </span>
    </div>
  );
}
