"use client";

import type { ClauseList } from "@/lib/exhumer";
import ECGLine from "@/components/ECGLine";
import ExportButton from "@/components/ExportButton";
import OSDTimer from "@/components/OSDTimer";

interface HeaderProps {
  clauses: ClauseList;
  title: string;
  /** Current contract text. Part of the page-level contract; the Header itself does not read it. */
  contractText: string;
}

/**
 * Page header: ghosted double-layer headline (the page's only h1), the REC
 * timer, the ECG vitals line, and the export button.
 */
export default function Header({ clauses, title }: HeaderProps) {
  return (
    <header className="flex flex-col gap-5 px-4 pt-6 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display relative inline-block text-3xl font-black tracking-widest sm:text-5xl">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-[3px] left-[4px] select-none text-bone-white opacity-30"
          >
            CLAUSE-EXHUMER
          </span>
          <span className="relative text-bone-white">CLAUSE-EXHUMER</span>
        </h1>
        <OSDTimer />
      </div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <ECGLine clauses={clauses} />
        <ExportButton title={title} clauses={clauses} />
      </div>
    </header>
  );
}
