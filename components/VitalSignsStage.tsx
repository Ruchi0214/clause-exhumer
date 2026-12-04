"use client";

import {
  dollarRiskNeutralized,
  unresurrectedTrapCount,
  type ClauseList,
} from "@/lib/exhumer";
import ScoreDisplay from "@/components/ScoreDisplay";
import CertificateDisplay from "@/components/CertificateDisplay";

interface VitalSignsStageProps {
  clauses: ClauseList;
  contractText: string;
  onResurrectAll: () => void;
}

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

/** Sticky dossier: score, neutralized risk, certificate, badge, resurrect-all. */
export default function VitalSignsStage({
  clauses,
  contractText,
  onResurrectAll,
}: VitalSignsStageProps) {
  const noTrapsLeft = unresurrectedTrapCount(clauses) === 0;

  return (
    <aside
      aria-label="Vital signs"
      className="border-2 border-solid border-bone-white/60 rounded-none shadow-[4px_4px_0px_0px_rgba(255,255,255,0.12)] bg-archival-black p-4 flex flex-col gap-5 lg:sticky lg:top-6 lg:self-start"
    >
      <h2 className="font-display text-lg uppercase tracking-widest">
        VITAL SIGNS
      </h2>

      <ScoreDisplay clauses={clauses} />

      <div>
        <p className="font-display text-xs uppercase tracking-widest text-bone-white/70">
          DOLLAR RISK NEUTRALIZED
        </p>
        <p className="mt-1 font-osd text-3xl text-electric-mint">
          {usd.format(dollarRiskNeutralized(clauses))}
        </p>
      </div>

      <CertificateDisplay contractText={contractText} clauses={clauses} />

      <div className="border-2 border-solid border-electric-mint rounded-none shadow-[4px_4px_0px_0px_rgba(255,255,255,0.12)] px-3 py-2 text-center font-osd text-sm text-electric-mint">
        fast-check PBT VERIFIED
      </div>

      <button
        type="button"
        onClick={onResurrectAll}
        disabled={noTrapsLeft}
        className="border-2 border-solid border-bone-white/60 rounded-none shadow-[4px_4px_0px_0px_rgba(255,255,255,0.12)] bg-archival-black px-4 py-3 font-display text-sm uppercase tracking-widest text-bone-white transition-colors hover:border-electric-mint hover:text-electric-mint disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-bone-white/60 disabled:hover:text-bone-white"
      >
        RESURRECT ALL TRAPS
      </button>
    </aside>
  );
}
