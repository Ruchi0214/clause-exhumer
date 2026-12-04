"use client";

import { useId, useState } from "react";
import { SAMPLES } from "@/lib/samples";

interface ArchiveBarProps {
  /** Index into SAMPLES of the current sample, or null for a custom contract. */
  activeSampleIndex: number | null;
  onLoadSample: (index: number) => void;
  onExhumeCustom: (text: string) => void;
}

const MAX_CONTRACT_CHARS = 100000;

const BUTTON =
  "border-2 border-solid rounded-none shadow-[4px_4px_0px_0px_rgba(255,255,255,0.12)] px-4 py-2 font-osd text-sm transition-colors";

export default function ArchiveBar({
  activeSampleIndex,
  onLoadSample,
  onExhumeCustom,
}: ArchiveBarProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [text, setText] = useState("");
  const [showEmptyError, setShowEmptyError] = useState(false);
  const drawerId = useId();
  const textareaId = useId();

  function submit() {
    if (text.trim() === "") {
      setShowEmptyError(true);
      return;
    }
    setShowEmptyError(false);
    setDrawerOpen(false);
    onExhumeCustom(text);
  }

  return (
    <nav aria-label="Archive bar" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-4">
        {SAMPLES.map((sample, index) => {
          const active = activeSampleIndex === index;
          return (
            <button
              key={sample.id}
              type="button"
              aria-pressed={active}
              onClick={() => onLoadSample(index)}
              className={`${BUTTON} ${
                active
                  ? "border-bone-white bg-bone-white text-archival-black"
                  : "border-bone-white/60 bg-archival-black text-bone-white hover:border-bone-white"
              }`}
            >
              {sample.shortLabel}
            </button>
          );
        })}
        <button
          type="button"
          aria-expanded={drawerOpen}
          aria-controls={drawerOpen ? drawerId : undefined}
          onClick={() => setDrawerOpen((open) => !open)}
          className={`${BUTTON} border-bone-white/60 bg-archival-black text-bone-white hover:border-bone-white`}
        >
          PASTE CUSTOM CONTRACT
        </button>
      </div>

      {drawerOpen && (
        <div
          id={drawerId}
          className="flex flex-col gap-3 border-2 border-solid border-bone-white/60 rounded-none shadow-[4px_4px_0px_0px_rgba(255,255,255,0.12)] bg-archival-black p-4"
        >
          <label
            htmlFor={textareaId}
            className="font-display text-xs uppercase tracking-widest text-bone-white/70"
          >
            CONTRACT TEXT
          </label>
          <textarea
            id={textareaId}
            value={text}
            maxLength={MAX_CONTRACT_CHARS}
            rows={10}
            onChange={(event) => {
              setText(event.target.value);
              setShowEmptyError(false);
            }}
            className="w-full resize-y border-2 border-solid border-bone-white/40 rounded-none bg-archival-black p-3 font-editorial text-sm text-bone-white"
          />
          {showEmptyError && (
            <p role="alert" className="font-osd text-sm text-blood-crimson">
              PASTE CONTRACT TEXT TO EXHUME
            </p>
          )}
          <div>
            <button
              type="button"
              onClick={submit}
              className={`${BUTTON} border-electric-mint bg-archival-black text-electric-mint hover:bg-electric-mint hover:text-archival-black`}
            >
              EXHUME CONTRACT
            </button>
          </div>
        </div>
      )}
    </nav>
  );
}
