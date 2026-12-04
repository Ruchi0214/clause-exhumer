"use client";

import { useEffect } from "react";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "framer-motion";
import {
  survivalScore,
  unresurrectedTrapCount,
  type ClauseList,
} from "@/lib/exhumer";

interface ScoreDisplayProps {
  clauses: ClauseList;
}

/** Counting duration in seconds. Must stay within 1000 ms. */
const COUNT_DURATION_S = 0.9;

/**
 * Animated 0-100 Survival Score. The value comes from the engine. Color is
 * driven by the count of unresurrected traps, not by the rounded score.
 */
export default function ScoreDisplay({ clauses }: ScoreDisplayProps) {
  const score = survivalScore(clauses);
  const remaining = unresurrectedTrapCount(clauses);
  const reduced = useReducedMotion();

  const value = useMotionValue(score);
  const shown = useTransform(value, (v) => Math.round(v));

  useEffect(() => {
    if (reduced) {
      value.set(score);
      return;
    }
    const controls = animate(value, score, {
      duration: COUNT_DURATION_S,
      ease: "easeOut",
      onComplete: () => value.set(score),
    });
    return () => controls.stop();
  }, [score, reduced, value]);

  const color = remaining > 0 ? "text-blood-crimson" : "text-electric-mint";

  return (
    <div>
      <p className="font-display text-xs uppercase tracking-widest text-bone-white/70">
        SURVIVAL SCORE
      </p>
      <p className={`font-osd text-7xl leading-none ${color}`}>
        <motion.span aria-hidden="true">{shown}</motion.span>
        <span className="sr-only">{score}</span>
        <span aria-hidden="true" className="ml-1 text-2xl text-bone-white/50">
          /100
        </span>
      </p>
    </div>
  );
}
