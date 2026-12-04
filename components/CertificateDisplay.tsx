"use client";

import { useEffect, useRef, useState } from "react";
import { auditHash, type ClauseList } from "@/lib/exhumer";

interface CertificateDisplayProps {
  contractText: string;
  clauses: ClauseList;
}

interface HashResult {
  key: string;
  hash: string | null; // null means the engine rejected
}

/**
 * Live SHA-256 certificate. Hashing is delegated to the engine; this component
 * only tracks which request is the latest and renders its outcome.
 */
export default function CertificateDisplay({
  contractText,
  clauses,
}: CertificateDisplayProps) {
  // Re-hash when the contract text or any isResurrected flag changes.
  const signature = clauses.map((c) => (c.isResurrected ? "1" : "0")).join("");
  const key = `${contractText}\u0000${signature}`;

  const clausesRef = useRef(clauses);
  useEffect(() => {
    clausesRef.current = clauses;
  });

  const latestRequest = useRef(0);
  const [result, setResult] = useState<HashResult | null>(null);

  useEffect(() => {
    const requestId = ++latestRequest.current;
    auditHash(contractText, clausesRef.current).then(
      (hash) => {
        if (requestId === latestRequest.current) setResult({ key, hash });
      },
      () => {
        if (requestId === latestRequest.current) setResult({ key, hash: null });
      },
    );
  }, [contractText, signature, key]);

  // Anything not computed for the current state counts as pending.
  const current = result !== null && result.key === key ? result : null;

  let body: string;
  let tone = "text-bone-white";
  if (current === null) {
    body = "COMPUTING…";
    tone = "text-bone-white/60";
  } else if (current.hash === null) {
    body = "HASH UNAVAILABLE: WEB CRYPTO REQUIRES A SECURE CONTEXT";
    tone = "text-blood-crimson";
  } else {
    body = current.hash;
  }

  return (
    <section
      aria-label="SHA-256 certificate"
      className="border-2 border-solid border-bone-white/60 rounded-none shadow-[4px_4px_0px_0px_rgba(255,255,255,0.12)] p-3"
    >
      <h3 className="font-display text-xs uppercase tracking-widest text-bone-white/70">
        SHA-256 CERTIFICATE
      </h3>
      <p
        className={`mt-2 font-osd text-sm break-all ${tone}`}
        aria-live="polite"
      >
        {body}
      </p>
    </section>
  );
}
