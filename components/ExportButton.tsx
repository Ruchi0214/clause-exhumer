"use client";

import { cleanContractMarkdown, type ClauseList } from "@/lib/exhumer";

const EXPORT_FILENAME = "clause-exhumer-clean-contract.md";

interface ExportButtonProps {
  title: string;
  clauses: ClauseList;
}

/**
 * Downloads the patched contract as Markdown. The file is built in the browser
 * from an object URL, so no network request is made.
 */
export default function ExportButton({ title, clauses }: ExportButtonProps) {
  const disabled = clauses.length === 0;

  function handleExport() {
    if (disabled) return;
    const markdown = cleanContractMarkdown(title, clauses);
    const blob = new Blob([markdown], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = EXPORT_FILENAME;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }

  return (
    <button
      type="button"
      onClick={handleExport}
      disabled={disabled}
      className="frame font-display cursor-pointer bg-archival-black px-4 py-3 text-xs font-bold tracking-widest text-bone-white transition-transform hover:translate-x-px hover:translate-y-px disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-x-0 disabled:hover:translate-y-0 sm:text-sm"
    >
      EXPORT CLEAN CONTRACT (.MD)
    </button>
  );
}
