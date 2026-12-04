/**
 * Clause-Exhumer engine.
 *
 * Pure, deterministic TypeScript: contract parsing, trap detection, exposure
 * dollars, resurrection, Survival Score, risk totals, SHA-256 audit hash and
 * clean Markdown export. No UI, React, clock, randomness, or network access.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type Severity = "CRITICAL" | "HIGH";

export type TrapTitle =
  | "Unilateral IP Assignment"
  | "Uncapped Indemnification"
  | "Silent Auto-Renewal"
  | "Net-90 Payment Delay"
  | "Perpetual Non-Compete"
  | "Unilateral Termination";

export interface Clause {
  id: string;
  text: string;
  isTrap: boolean;
  trapTitle: TrapTitle | null;
  severity: Severity | null;
  plainEnglishWarning: string | null;
  exposureDollars: number;
  counterRedline: string | null;
  isResurrected: boolean;
}

export type ClauseList = Clause[];

export interface TrapDefinition {
  title: TrapTitle;
  severity: Severity;
  /** Case-insensitive, non-global patterns. */
  patterns: RegExp[];
  /** Positive integer, used when the clause has no dollar amount. */
  defaultExposure: number;
  plainEnglishWarning: string;
  counterRedline: string;
}

// ---------------------------------------------------------------------------
// Detection patterns
//
// Gaps between phrases are bounded ({0,N}) so matching stays linear-ish on
// very long single-line input (pasted contracts can be 100,000 characters).
// ---------------------------------------------------------------------------

/** 90 or more, as digits or words. */
const NINETY_PLUS =
  "(?:9\\d|[1-9]\\d{2,}|ninety|(?:one|two|three|four|five|six|seven|eight|nine)\\s+hundred)";

/** 60 or more, as digits or words (a "long" cancellation notice window). */
const SIXTY_PLUS =
  "(?:[6-9]\\d|[1-9]\\d{2,}|sixty|seventy|eighty|ninety|(?:one|two|three|four|five|six|seven|eight|nine)\\s+hundred)";

/** Two or more years, as digits or words. */
const MULTI_YEARS =
  "(?:(?:[2-9]|[1-9]\\d+)|two|three|four|five|six|seven|eight|nine|ten)[\\s-]*(?:\\(\\d+\\)\\s*)?years?";

const PERPETUAL = "(?:perpetu\\w*|in\\s+perpetuity|indefinite\\w*)";

const DAYS = "\\s*(?:\\(\\d+\\))?\\s*(?:calendar\\s+|business\\s+)?days?";

const IP_PATTERNS: RegExp[] = [
  /\bpre-?existing\s+(?:ip|intellectual\s+property|inventions?|materials?|works?)/i,
  /\bassign\w*\b[\s\S]{0,120}\b(?:all|any|every)\b[\s\S]{0,120}\b(?:intellectual\s+property|work\s+product|ip|inventions?)\b/i,
  /\b(?:all|any|every)\b[\s\S]{0,80}\b(?:intellectual\s+property|work\s+product|inventions?)\b[\s\S]{0,160}\b(?:assign\w*|belongs?|vests?|owned|property\s+of)\b/i,
  /\b(?:outside|unrelated\s+to)\b[\s\S]{0,60}\b(?:scope|engagement|services|working\s+hours)\b[\s\S]{0,120}\b(?:assign\w*|owned|belongs?|property\s+of)\b/i,
];

const INDEMNITY_PATTERNS: RegExp[] = [
  /\bindemnif\w*/i,
  /\bhold\s+harmless\b/i,
  /\bunlimited\s+liability\b/i,
  /\buncapped\b/i,
  /\bwithout\s+(?:any\s+)?cap\b/i,
  /\bno\s+(?:limit|cap)\s+(?:on|to)\s+(?:its\s+|the\s+|your\s+)?(?:liability|indemn\w*)/i,
];

const RENEWAL_PATTERNS: RegExp[] = [
  /\bauto(?:matic(?:ally)?)?[\s-]*renew\w*/i,
  /\brenews?\s+(?:automatically|without\s+notice)\b/i,
  /\bautomatically\s+(?:renew\w*|extend\w*)\b/i,
  new RegExp(
    `\\b${SIXTY_PLUS}${DAYS}['\\u2019]?\\s+(?:(?:prior|advance|written)\\s+)*notice\\b`,
    "i",
  ),
];

const NET90_PATTERNS: RegExp[] = [
  new RegExp(`\\bnet[\\s-]*${NINETY_PLUS}\\b`, "i"),
  new RegExp(
    `\\b${NINETY_PLUS}${DAYS}[\\s\\S]{0,60}\\b(?:after|from|of)\\b[\\s\\S]{0,40}\\binvoice`,
    "i",
  ),
  new RegExp(
    `\\b(?:payments?|invoices?|fees?|amounts?)\\b[\\s\\S]{0,80}\\b(?:due|payable|paid)\\b[\\s\\S]{0,80}\\b${NINETY_PLUS}${DAYS}`,
    "i",
  ),
];

const NONCOMPETE_PATTERNS: RegExp[] = [
  /\bnon[\s-]?compet\w*/i,
  /\bnot\s+(?:directly\s+or\s+indirectly\s+)?(?:compete|engage\s+in\s+(?:any\s+|a\s+)?competing)\b/i,
  new RegExp(
    `\\b(?:compet\\w*|solicit\\w*)\\b[\\s\\S]{0,200}\\b(?:${PERPETUAL}|${MULTI_YEARS})`,
    "i",
  ),
  new RegExp(
    `\\b(?:${PERPETUAL}|${MULTI_YEARS})[\\s\\S]{0,200}\\b(?:compet\\w*|solicit\\w*)`,
    "i",
  ),
];

const TERMINATION_PATTERNS: RegExp[] = [
  /\bterminat\w*\b[\s\S]{0,120}\b(?:at\s+will|at\s+(?:any\s+time|its\s+(?:sole\s+)?(?:discretion|option))|without\s+(?:cause|notice|reason)|for\s+any\s+(?:reason|or\s+no\s+reason))/i,
  /\bsole\s+discretion\b[\s\S]{0,80}\bterminat\w*/i,
];

/**
 * Ordered trap definitions. Index is Trap_Order: when a clause matches more
 * than one type, the earliest entry wins.
 */
export const TRAP_DEFINITIONS: readonly TrapDefinition[] = [
  {
    title: "Unilateral IP Assignment",
    severity: "CRITICAL",
    patterns: IP_PATTERNS,
    defaultExposure: 25000,
    plainEnglishWarning:
      "This clause hands the other party ownership of everything you make, including work you created before or outside this engagement. You could lose rights to your own tools and ideas.",
    counterRedline:
      "Upon full payment, Contractor assigns to Client ownership of the deliverables created specifically for Client under this Agreement. Contractor keeps all rights to tools, methods, and work created before or outside this Agreement.",
  },
  {
    title: "Uncapped Indemnification",
    severity: "CRITICAL",
    patterns: INDEMNITY_PATTERNS,
    defaultExposure: 50000,
    plainEnglishWarning:
      "You must cover the other party's losses and legal costs with no ceiling. One claim could cost far more than the contract is worth.",
    counterRedline:
      "Each party is responsible only for losses caused by its own negligence or willful misconduct, and each party's total liability under this Agreement is capped at the fees paid in the twelve (12) months before the claim.",
  },
  {
    title: "Silent Auto-Renewal",
    severity: "HIGH",
    patterns: RENEWAL_PATTERNS,
    defaultExposure: 12000,
    plainEnglishWarning:
      "The contract rolls into a new term on its own, or you must give a very long notice to stop it. Miss the window and you are locked in again.",
    counterRedline:
      "This Agreement continues for a new term only if both parties agree in writing. Vendor will send a reminder at least thirty (30) days before the term ends.",
  },
  {
    title: "Net-90 Payment Delay",
    severity: "HIGH",
    patterns: NET90_PATTERNS,
    defaultExposure: 15000,
    plainEnglishWarning:
      "You will wait 90 days or more to be paid after you invoice. That strains your cash flow and works as a free loan to the other party.",
    counterRedline:
      "Client will pay each undisputed invoice within thirty (30) days of the invoice date. Late amounts accrue interest at one percent (1%) per month.",
  },
  {
    title: "Perpetual Non-Compete",
    severity: "CRITICAL",
    patterns: NONCOMPETE_PATTERNS,
    defaultExposure: 40000,
    plainEnglishWarning:
      "You are barred from working in your field or approaching clients for years, or forever. This can block your livelihood after the contract ends.",
    counterRedline:
      "During the term of this Agreement, Contractor will not use Client's confidential information for the benefit of a third party. Nothing in this Agreement limits Contractor's right to work with other clients after the term ends.",
  },
  {
    title: "Unilateral Termination",
    severity: "HIGH",
    patterns: TERMINATION_PATTERNS,
    defaultExposure: 10000,
    plainEnglishWarning:
      "Only the other party can end the deal at will, with no cause or no warning. You could lose the work and income with no recourse.",
    counterRedline:
      "Either party may end this Agreement by giving the other thirty (30) days' written notice. Client will pay for all work completed through the end date.",
  },
];

// ---------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------

/** First dollar amount: "$" + digits, optional comma groups, optional decimals. */
const DOLLAR_AMOUNT = /\$(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?/;

function toSafeString(value: unknown): string {
  if (typeof value === "string") return value;
  try {
    return value === null || value === undefined ? "" : String(value);
  } catch {
    return "";
  }
}

/** Whole-dollar value of the first Dollar_Amount in `text`, or null if none. */
function firstDollarAmount(text: string): number | null {
  const match = DOLLAR_AMOUNT.exec(text);
  if (!match) return null;
  const whole = match[0].slice(1).replace(/,/g, "").split(".")[0];
  const value = Number(whole);
  if (!Number.isFinite(value) || value > Number.MAX_SAFE_INTEGER) {
    return Number.MAX_SAFE_INTEGER;
  }
  return value;
}

function findTrap(text: string): TrapDefinition | null {
  for (const definition of TRAP_DEFINITIONS) {
    for (const pattern of definition.patterns) {
      if (pattern.test(text)) return definition;
    }
  }
  return null;
}

function buildClause(text: string, index: number): Clause {
  const id = `clause-${index + 1}`;
  const trap = findTrap(text);
  if (!trap) {
    return {
      id,
      text,
      isTrap: false,
      trapTitle: null,
      severity: null,
      plainEnglishWarning: null,
      exposureDollars: 0,
      counterRedline: null,
      isResurrected: false,
    };
  }
  const dollars = firstDollarAmount(text);
  return {
    id,
    text,
    isTrap: true,
    trapTitle: trap.title,
    severity: trap.severity,
    plainEnglishWarning: trap.plainEnglishWarning,
    exposureDollars: dollars === null ? trap.defaultExposure : dollars,
    counterRedline: trap.counterRedline,
    isResurrected: false,
  };
}

/**
 * Splits contract text into numbered clauses and classifies each one.
 * Never throws, for any input.
 */
export function parseContract(contractText: string): ClauseList {
  const normalized = toSafeString(contractText)
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");

  const clauses: ClauseList = [];
  for (const segment of normalized.split(/\n\s*\n/)) {
    const text = segment.trim();
    if (text.length === 0) continue;
    clauses.push(buildClause(text, clauses.length));
  }
  return clauses;
}

// ---------------------------------------------------------------------------
// Resurrection
// ---------------------------------------------------------------------------

/**
 * Returns a new list in which the trap clause with `id` is resurrected.
 * Unknown ids, non-traps, and already-resurrected traps yield an equal list.
 * The input is never mutated.
 */
export function resurrect(clauses: ClauseList, id: string): ClauseList {
  return clauses.map((clause) =>
    clause.id === id && clause.isTrap && !clause.isResurrected
      ? { ...clause, isResurrected: true }
      : { ...clause },
  );
}

/** Returns a new list in which every trap clause is resurrected. */
export function resurrectAll(clauses: ClauseList): ClauseList {
  return clauses.map((clause) =>
    clause.isTrap ? { ...clause, isResurrected: true } : { ...clause },
  );
}

// ---------------------------------------------------------------------------
// Score and risk totals
// ---------------------------------------------------------------------------

function severityWeight(severity: Severity | null): number {
  return severity === "CRITICAL" ? 2 : 1;
}

/**
 * Severity-weighted resurrection percentage (CRITICAL = 2, HIGH = 1), rounded
 * half up to an integer in [0, 100]. 100 when there are no traps.
 */
export function survivalScore(clauses: ClauseList): number {
  let totalWeight = 0;
  let resurrectedWeight = 0;
  for (const clause of clauses) {
    if (!clause.isTrap) continue;
    const weight = severityWeight(clause.severity);
    totalWeight += weight;
    if (clause.isResurrected) resurrectedWeight += weight;
  }
  if (totalWeight === 0) return 100;
  // Integer form of floor(resurrected / total * 100 + 0.5): exact, no float error.
  const score = Math.floor(
    (200 * resurrectedWeight + totalWeight) / (2 * totalWeight),
  );
  return Math.min(100, Math.max(0, score));
}

/** Sum of `exposureDollars` over resurrected trap clauses. */
export function dollarRiskNeutralized(clauses: ClauseList): number {
  let total = 0;
  for (const clause of clauses) {
    if (clause.isTrap && clause.isResurrected) total += clause.exposureDollars;
  }
  return total;
}

/** Number of trap clauses that are not yet resurrected. */
export function unresurrectedTrapCount(clauses: ClauseList): number {
  let count = 0;
  for (const clause of clauses) {
    if (clause.isTrap && !clause.isResurrected) count += 1;
  }
  return count;
}

// ---------------------------------------------------------------------------
// Audit hash
// ---------------------------------------------------------------------------

/**
 * SHA-256 (64 lowercase hex characters) of the contract text followed by each
 * clause's `id:isResurrected`, joined with U+0000. Rejects with an Error if
 * Web Crypto is unavailable.
 */
export async function auditHash(
  contractText: string,
  clauses: ClauseList,
): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error(
      "Web Crypto is unavailable: crypto.subtle requires a secure context (HTTPS or localhost).",
    );
  }
  const canonical =
    toSafeString(contractText) +
    "\u0000" +
    clauses.map((clause) => `${clause.id}:${clause.isResurrected}`).join("\u0000");
  const bytes = new TextEncoder().encode(canonical);
  const digest = await subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

// ---------------------------------------------------------------------------
// Markdown export
// ---------------------------------------------------------------------------

/**
 * Markdown with a level-1 title, then one block per clause (counter-redline
 * for resurrected traps, original text otherwise) separated by one blank line.
 */
export function cleanContractMarkdown(
  title: string,
  clauses: ClauseList,
): string {
  const blocks = clauses.map((clause) =>
    clause.isTrap && clause.isResurrected && clause.counterRedline !== null
      ? clause.counterRedline
      : clause.text,
  );
  return [`# ${toSafeString(title)}`, ...blocks].join("\n\n");
}
