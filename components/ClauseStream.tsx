"use client";

import ClauseCard from "@/components/ClauseCard";
import type { ClauseList } from "@/lib/exhumer";

interface ClauseStreamProps {
  clauses: ClauseList;
  onResurrect: (id: string) => void;
}

/** One framed card per clause, in contract order. */
export default function ClauseStream({
  clauses,
  onResurrect,
}: ClauseStreamProps) {
  const hasTraps = clauses.some((clause) => clause.isTrap);

  return (
    <section aria-label="Clause stream" className="flex flex-col gap-6">
      {!hasTraps && (
        <p
          role="status"
          className="border-2 border-solid border-electric-mint rounded-none shadow-[4px_4px_0px_0px_rgba(255,255,255,0.12)] px-4 py-3 font-osd text-sm text-electric-mint"
        >
          NO BURIED TRAPS DETECTED
        </p>
      )}
      {clauses.map((clause, index) => (
        <ClauseCard
          key={clause.id}
          clause={clause}
          number={index + 1}
          onResurrect={onResurrect}
        />
      ))}
    </section>
  );
}
