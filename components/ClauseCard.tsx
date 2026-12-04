"use client";

import { useLayoutEffect, useRef } from "react";
import { motion, useAnimationControls, useReducedMotion } from "framer-motion";
import type { Clause } from "@/lib/exhumer";

interface ClauseCardProps {
  clause: Clause;
  /** 1-based position in the clause list. */
  number: number;
  onResurrect: (id: string) => void;
}

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

/** VHS tracking glitch: horizontal shift of at most 3px. */
const GLITCH_X = [0, -3, 3, -2, 2, -1, 0];

/** Flip duration in seconds. Must stay within 700 ms. */
const FLIP_DURATION_S = 0.5;

const FRAME =
  "border-2 border-solid rounded-none shadow-[4px_4px_0px_0px_rgba(255,255,255,0.12)] bg-archival-black p-4 transition-colors duration-500";

export default function ClauseCard({
  clause,
  number,
  onResurrect,
}: ClauseCardProps) {
  const reduced = useReducedMotion();
  const flip = useAnimationControls();
  const wasResurrected = useRef(clause.isResurrected);

  // Flip about the vertical axis when a trap becomes resurrected.
  useLayoutEffect(() => {
    if (clause.isResurrected && !wasResurrected.current && !reduced) {
      flip.start({
        rotateY: [90, 0],
        transition: { duration: FLIP_DURATION_S, ease: "easeOut" },
      });
    }
    wasResurrected.current = clause.isResurrected;
  }, [clause.isResurrected, reduced, flip]);

  const unresurrectedTrap = clause.isTrap && !clause.isResurrected;
  const resurrected = clause.isTrap && clause.isResurrected;
  const glitching = unresurrectedTrap && !reduced;

  const border = unresurrectedTrap
    ? "border-blood-crimson"
    : resurrected
      ? "border-electric-mint"
      : "border-bone-white/30";

  return (
    <motion.article
      aria-label={`Clause ${String(number).padStart(2, "0")}`}
      animate={glitching ? { x: GLITCH_X } : { x: 0 }}
      transition={
        glitching
          ? { duration: 0.6, repeat: Infinity, repeatDelay: 1.4, ease: "linear" }
          : { duration: 0 }
      }
    >
      <motion.div
        animate={flip}
        style={{ transformPerspective: 1000 }}
        className={`${FRAME} ${border}`}
      >
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-osd text-sm text-bone-white/70">
            CLAUSE {String(number).padStart(2, "0")}
          </span>

          {clause.isTrap && (
            <>
              <h3
                className={`font-display text-sm uppercase tracking-widest ${
                  resurrected ? "text-electric-mint" : "text-blood-crimson"
                }`}
              >
                {clause.trapTitle}
              </h3>
              <span
                className={`border-2 border-solid rounded-none px-2 py-0.5 font-osd text-xs ${
                  resurrected
                    ? "border-electric-mint text-electric-mint"
                    : "border-blood-crimson text-blood-crimson"
                }`}
              >
                {clause.severity}
              </span>
              {unresurrectedTrap && (
                <span className="ml-auto border-2 border-solid border-blood-crimson rounded-none px-2 py-0.5 font-osd text-xs text-blood-crimson">
                  {usd.format(clause.exposureDollars)} EXPOSURE
                </span>
              )}
            </>
          )}
        </div>

        {resurrected && (
          <p className="mt-3 font-osd text-xs uppercase text-electric-mint">
            COUNTER-REDLINE
          </p>
        )}
        <p className="mt-3 whitespace-pre-wrap break-words font-editorial text-base leading-relaxed text-bone-white">
          {resurrected ? clause.counterRedline : clause.text}
        </p>

        {unresurrectedTrap && (
          <>
            <p className="mt-4 border-l-2 border-solid border-blood-crimson pl-3 font-editorial text-sm leading-relaxed text-bone-white/80">
              <span className="font-osd text-xs uppercase text-blood-crimson">
                PLAIN ENGLISH:{" "}
              </span>
              {clause.plainEnglishWarning}
            </p>
            <button
              type="button"
              onClick={() => onResurrect(clause.id)}
              className="mt-4 border-2 border-solid border-blood-crimson rounded-none shadow-[4px_4px_0px_0px_rgba(255,255,255,0.12)] bg-archival-black px-4 py-2 font-display text-xs uppercase tracking-widest text-blood-crimson transition-colors hover:bg-blood-crimson hover:text-archival-black"
            >
              RESURRECT CLAUSE
            </button>
          </>
        )}

        {resurrected && (
          <p className="mt-4 font-display text-xs uppercase tracking-widest text-electric-mint">
            RESURRECTED
          </p>
        )}
      </motion.div>
    </motion.article>
  );
}
