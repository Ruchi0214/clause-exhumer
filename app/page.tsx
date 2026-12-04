"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import ArchiveBar from "@/components/ArchiveBar";
import ClauseStream from "@/components/ClauseStream";
import Header from "@/components/Header";
import VitalSignsStage from "@/components/VitalSignsStage";
import {
  parseContract,
  resurrect,
  resurrectAll,
  type ClauseList,
} from "@/lib/exhumer";
import { SAMPLES } from "@/lib/samples";

const CUSTOM_TITLE = "CUSTOM CONTRACT";

/**
 * Exhumer page. Owns the current contract (title, text, clauses) and the
 * active sample. All parsing and resurrection is delegated to lib/exhumer.ts.
 */
export default function Home() {
  const reduceMotion = useReducedMotion();

  const [title, setTitle] = useState<string>(SAMPLES[0].title);
  const [contractText, setContractText] = useState<string>(SAMPLES[0].text);
  // Parsed synchronously so the prerendered page already shows clauses.
  const [clauses, setClauses] = useState<ClauseList>(() =>
    parseContract(SAMPLES[0].text),
  );
  const [activeSampleIndex, setActiveSampleIndex] = useState<number | null>(0);

  const loadSample = (index: number) => {
    const sample = SAMPLES[index];
    if (!sample) return;
    setTitle(sample.title);
    setContractText(sample.text);
    setClauses(parseContract(sample.text));
    setActiveSampleIndex(index);
  };

  const exhumeCustom = (text: string) => {
    setTitle(CUSTOM_TITLE);
    setContractText(text);
    setClauses(parseContract(text));
    setActiveSampleIndex(null);
  };

  const handleResurrect = (id: string) => {
    setClauses((current) => resurrect(current, id));
  };

  const handleResurrectAll = () => {
    setClauses((current) => resurrectAll(current));
  };

  // Subtle scrollytelling: fade/slide in once as each section enters view.
  const headingMotion = reduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 12 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, amount: 0.5 },
        transition: { duration: 0.5, ease: "easeOut" as const },
      };

  const stageMotion = reduceMotion
    ? {}
    : {
        initial: { opacity: 0, x: 16 },
        whileInView: { opacity: 1, x: 0 },
        viewport: { once: true, amount: 0.1 },
        transition: { duration: 0.6, ease: "easeOut" as const },
      };

  return (
    <div className="flex flex-1 flex-col bg-archival-black text-bone-white">
      <Header
        clauses={clauses}
        title={title}
        contractText={contractText}
      />

      <main className="flex flex-1 flex-col gap-6 px-4 pb-16 pt-6 sm:px-8">
        <ArchiveBar
          activeSampleIndex={activeSampleIndex}
          onLoadSample={loadSample}
          onExhumeCustom={exhumeCustom}
        />

        {/*
          Below 1024px: one column, stage above stream (via order classes).
          From 1024px: 65% / 35% columns. The right cell stretches to the full
          row height so the stage's own `lg:sticky lg:top-6` has room to pin.
        */}
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[65fr_35fr]">
          <div className="order-2 min-w-0 lg:order-1">
            <motion.h2
              {...headingMotion}
              className="mb-6 font-display text-lg uppercase tracking-widest sm:text-xl"
            >
              {title}
            </motion.h2>
            <ClauseStream clauses={clauses} onResurrect={handleResurrect} />
          </div>

          <motion.div
            {...stageMotion}
            className="order-1 min-w-0 lg:order-2 lg:self-stretch"
          >
            <VitalSignsStage
              clauses={clauses}
              contractText={contractText}
              onResurrectAll={handleResurrectAll}
            />
          </motion.div>
        </div>
      </main>
    </div>
  );
}
