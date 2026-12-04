import { afterEach, describe, expect, it, vi } from "vitest";
import * as fc from "fast-check";

import {
  TRAP_DEFINITIONS,
  auditHash,
  cleanContractMarkdown,
  dollarRiskNeutralized,
  parseContract,
  resurrect,
  resurrectAll,
  survivalScore,
  unresurrectedTrapCount,
  type Clause,
  type ClauseList,
  type TrapTitle,
} from "../lib/exhumer";
import { SAMPLES } from "../lib/samples";

const RUNS = { numRuns: 500 };

// ---------------------------------------------------------------------------
// Generators
// ---------------------------------------------------------------------------

/** One phrase per trap type, in Trap_Order. Each triggers only its own type. */
const TYPE_PHRASES: Array<{ title: TrapTitle; phrase: string }> = [
  {
    title: "Unilateral IP Assignment",
    phrase:
      "Contractor hereby assigns to Client all intellectual property and work product.",
  },
  {
    title: "Uncapped Indemnification",
    phrase: "Customer shall indemnify and hold harmless Vendor.",
  },
  {
    title: "Silent Auto-Renewal",
    phrase: "This Agreement renews automatically each year.",
  },
  { title: "Net-90 Payment Delay", phrase: "Payment is due on Net-90 terms." },
  {
    title: "Perpetual Non-Compete",
    phrase: "Contractor agrees to a non-compete covenant.",
  },
  {
    title: "Unilateral Termination",
    phrase: "Vendor may terminate this Agreement at will.",
  },
];

/** Extra trap-triggering wording that exercises other pattern alternatives. */
const EXTRA_PHRASES = [
  "Customer accepts unlimited liability for any claim.",
  "The term will auto-renew unless cancelled with 120 days prior notice.",
  "Each invoice is payable within ninety (90) days after the invoice date.",
  "Contractor shall not compete with Client for five (5) years.",
  "Vendor may terminate for any reason or no reason.",
  "All pre-existing IP belongs to Client.",
  "A perpetual restriction on soliciting clients applies.",
];

const ALL_PHRASES: string[] = [
  ...TYPE_PHRASES.map((entry) => entry.phrase),
  ...EXTRA_PHRASES,
];

const AMOUNTS = ["$48,000", "$1,250.75", "$0", "$7", "$99999999999999999999"];

/** Gap longer than any bounded pattern gap (max 200), so phrases cannot cross-match. */
const GAP = " lorem ipsum dolor sit amet".repeat(12);

const separator = fc.constantFrom(
  "\n\n",
  "\n\n\n",
  "\n  \n",
  "\r\n\r\n",
  "\r\r",
  " ",
  "\n",
  ". ",
);

const casedPhrase = fc
  .tuple(
    fc.constantFrom(...ALL_PHRASES),
    fc.constantFrom<"same" | "upper" | "lower">("same", "upper", "lower"),
  )
  .map(([phrase, casing]) =>
    casing === "upper"
      ? phrase.toUpperCase()
      : casing === "lower"
        ? phrase.toLowerCase()
        : phrase,
  );

const noisyString = fc.string({
  unit: fc.constantFrom("a", "B", " ", "\n", "\r", "\t", "$", "0", "1", ",", ".", "-"),
  maxLength: 60,
});

const segment = fc.oneof(
  { weight: 4, arbitrary: casedPhrase },
  { weight: 2, arbitrary: fc.constantFrom(...AMOUNTS) },
  { weight: 2, arbitrary: fc.constantFrom("Governing law is Delaware.", "Parties meet monthly.") },
  { weight: 1, arbitrary: noisyString },
  { weight: 1, arbitrary: fc.string({ maxLength: 40 }) },
);

/** Trap phrases mixed with filler, arbitrary text, and runs of blank lines. */
const seededContract: fc.Arbitrary<string> = fc
  .array(fc.tuple(segment, separator), { maxLength: 14 })
  .map((parts) => parts.map(([text, sep]) => text + sep).join(""));

/** Arbitrary strings of several flavors plus trap-seeded contracts. */
const contractInput: fc.Arbitrary<string> = fc.oneof(
  { weight: 1, arbitrary: fc.string({ maxLength: 200 }) },
  { weight: 1, arbitrary: fc.string({ unit: "grapheme", maxLength: 100 }) },
  { weight: 1, arbitrary: fc.string({ unit: "binary", maxLength: 100 }) },
  { weight: 1, arbitrary: noisyString },
  { weight: 4, arbitrary: seededContract },
);

/** A trap-seeded contract that always contains at least one trap clause. */
const contractWithTrap: fc.Arbitrary<string> = fc
  .tuple(seededContract, fc.constantFrom(...TYPE_PHRASES))
  .map(([text, entry]) => `${text}\n\n${entry.phrase}`);

const resurrectionMask = fc.array(fc.boolean(), { maxLength: 40 });

/** Resurrects the traps selected by `mask` (cycled over clause positions). */
function applyMask(clauses: ClauseList, mask: boolean[]): ClauseList {
  if (mask.length === 0) return clauses;
  let result = clauses;
  clauses.forEach((clause, index) => {
    if (mask[index % mask.length]) result = resurrect(result, clause.id);
  });
  return result;
}

/** A parsed list with a random subset of its traps resurrected. */
const clauseListArb: fc.Arbitrary<ClauseList> = fc
  .tuple(contractInput, resurrectionMask)
  .map(([text, mask]) => applyMask(parseContract(text), mask));

const clauseListWithTrapArb: fc.Arbitrary<{ text: string; clauses: ClauseList }> =
  fc.tuple(contractWithTrap, resurrectionMask).map(([text, mask]) => ({
    text,
    clauses: applyMask(parseContract(text), mask),
  }));

function deepFreeze(clauses: ClauseList): void {
  for (const clause of clauses) Object.freeze(clause);
  Object.freeze(clauses);
}

const SEVERITY_BY_TITLE: Record<TrapTitle, "CRITICAL" | "HIGH"> = {
  "Unilateral IP Assignment": "CRITICAL",
  "Uncapped Indemnification": "CRITICAL",
  "Perpetual Non-Compete": "CRITICAL",
  "Silent Auto-Renewal": "HIGH",
  "Net-90 Payment Delay": "HIGH",
  "Unilateral Termination": "HIGH",
};

function groupDigits(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

// ---------------------------------------------------------------------------
// Generator sanity
// ---------------------------------------------------------------------------

describe("generators", () => {
  it("trap phrases classify as their own trap type", () => {
    for (const { title, phrase } of TYPE_PHRASES) {
      const [clause] = parseContract(phrase);
      expect(clause.trapTitle).toBe(title);
    }
  });

  it("seeded contracts frequently yield Trap_Clauses", () => {
    const samples = fc.sample(seededContract, { numRuns: 100, seed: 42 });
    const withTraps = samples.filter((text) =>
      parseContract(text).some((clause) => clause.isTrap),
    );
    expect(withTraps.length).toBeGreaterThan(30);
  });
});

// ---------------------------------------------------------------------------
// Properties 1-5: parsing
// ---------------------------------------------------------------------------

describe("parsing properties", () => {
  it("Feature: clause-exhumer, Property 1: parsing never throws", () => {
    // **Validates: Requirements 3.7, 11.5**
    fc.assert(
      fc.property(contractInput, (text) => {
        expect(() => parseContract(text)).not.toThrow();
        expect(Array.isArray(parseContract(text))).toBe(true);
      }),
      RUNS,
    );
  });

  it("Feature: clause-exhumer, Property 2: parsing is deterministic", () => {
    // **Validates: Requirements 3.8, 4.9, 7.6**
    fc.assert(
      fc.property(contractInput, (text) => {
        const first = parseContract(text);
        const second = parseContract(text);
        expect(second).toEqual(first);
        expect(survivalScore(second)).toBe(survivalScore(first));
      }),
      RUNS,
    );
  });

  it("Feature: clause-exhumer, Property 3: line-ending normalization is invariant", () => {
    // **Validates: Requirements 3.1**
    fc.assert(
      fc.property(
        contractInput.map((text) => text.replace(/\r/g, "")),
        (text) => {
          const base = parseContract(text);
          expect(parseContract(text.replace(/\n/g, "\r\n"))).toEqual(base);
          expect(parseContract(text.replace(/\n/g, "\r"))).toEqual(base);
        },
      ),
      RUNS,
    );
  });

  it("Feature: clause-exhumer, Property 4: clause segments are clean and ordered", () => {
    // **Validates: Requirements 3.2, 3.3, 3.4, 3.5, 3.9**
    fc.assert(
      fc.property(contractInput, (text) => {
        const normalized = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
        const clauses = parseContract(text);
        let cursor = 0;
        clauses.forEach((clause, index) => {
          expect(clause.text.length).toBeGreaterThan(0);
          expect(clause.text).toBe(clause.text.trim());
          expect(/\n\s*\n/.test(clause.text)).toBe(false);
          expect(clause.id).toBe(`clause-${index + 1}`);
          expect(clause.isResurrected).toBe(false);
          const position = normalized.indexOf(clause.text, cursor);
          expect(position).toBeGreaterThanOrEqual(cursor);
          cursor = position + clause.text.length;
        });
        if (text.trim().length === 0) expect(clauses).toEqual([]);
      }),
      RUNS,
    );
  });

  it("Feature: clause-exhumer, Property 5: field consistency keyed on trap status", () => {
    // **Validates: Requirements 4.4, 4.7, 4.8, 5.1, 5.4**
    // Requirement 5.1 makes a "$0" amount yield exposureDollars 0, so a trap's
    // exposure is positive unless its first dollar amount is zero-valued.
    fc.assert(
      fc.property(contractInput, (text) => {
        for (const clause of parseContract(text)) {
          if (clause.isTrap) {
            expect(clause.trapTitle).not.toBeNull();
            expect(clause.severity).not.toBeNull();
            expect(clause.plainEnglishWarning).toBeTruthy();
            expect(clause.counterRedline).toBeTruthy();
            expect(Number.isSafeInteger(clause.exposureDollars)).toBe(true);
            expect(clause.exposureDollars).toBeGreaterThanOrEqual(0);
            if (!/\$\d/.test(clause.text)) {
              expect(clause.exposureDollars).toBeGreaterThan(0);
            }
            if (clause.exposureDollars === 0) {
              expect(/\$0/.test(clause.text)).toBe(true);
            }
          } else {
            expect(clause.trapTitle).toBeNull();
            expect(clause.severity).toBeNull();
            expect(clause.plainEnglishWarning).toBeNull();
            expect(clause.counterRedline).toBeNull();
            expect(clause.exposureDollars).toBe(0);
          }
        }
      }),
      RUNS,
    );
  });
});

// ---------------------------------------------------------------------------
// Properties 6-8: detection
// ---------------------------------------------------------------------------

describe("detection properties", () => {
  it("Feature: clause-exhumer, Property 6: detection is case-insensitive and order-resolved", () => {
    // **Validates: Requirements 4.1, 4.2, 4.3**
    fc.assert(
      fc.property(
        fc.shuffledSubarray(TYPE_PHRASES, { minLength: 1 }),
        (entries) => {
          const text = entries.map((entry) => entry.phrase).join(GAP);
          const expectedTitle = [...entries].sort(
            (a, b) =>
              TYPE_PHRASES.findIndex((t) => t.title === a.title) -
              TYPE_PHRASES.findIndex((t) => t.title === b.title),
          )[0].title;

          for (const variant of [text, text.toUpperCase(), text.toLowerCase()]) {
            const clauses = parseContract(variant);
            expect(clauses).toHaveLength(1);
            expect(clauses[0].isTrap).toBe(true);
            expect(clauses[0].trapTitle).toBe(expectedTitle);
          }
        },
      ),
      RUNS,
    );
  });

  it("Feature: clause-exhumer, Property 7: severity and weight match the trap type", () => {
    // **Validates: Requirements 4.5, 4.6, 7.1**
    fc.assert(
      fc.property(contractInput, (text) => {
        const traps = parseContract(text).filter((clause) => clause.isTrap);
        for (const clause of traps) {
          expect(clause.severity).toBe(SEVERITY_BY_TITLE[clause.trapTitle as TrapTitle]);
        }
        // Weight 2 for CRITICAL, 1 for HIGH, observed through the score:
        // resurrecting one trap out of a CRITICAL+HIGH pair scores 67 or 33.
      }),
      RUNS,
    );

    const [critical, high] = parseContract(
      `${TYPE_PHRASES[0].phrase}\n\n${TYPE_PHRASES[2].phrase}`,
    );
    expect(survivalScore(resurrect([critical, high], critical.id))).toBe(67);
    expect(survivalScore(resurrect([critical, high], high.id))).toBe(33);
  });

  it("Feature: clause-exhumer, Property 8: exposure equals the first dollar amount", () => {
    // **Validates: Requirements 5.1, 5.2, 5.3, 5.5**
    const amount = fc.tuple(
      // BigInt() calls, not literals: tsconfig targets ES2017.
      fc.bigInt({ min: BigInt(0), max: BigInt("10000000000000000000000000") }),
      fc.boolean(),
      fc.option(fc.nat(99), { nil: null }),
    );
    fc.assert(
      fc.property(
        fc.constantFrom(...TYPE_PHRASES),
        amount,
        (entry, [value, grouped, cents]) => {
          const digits = value.toString();
          const formatted =
            "$" +
            (grouped ? groupDigits(digits) : digits) +
            (cents === null ? "" : `.${String(cents).padStart(2, "0")}`);
          const text = `${entry.phrase} The figure is ${formatted} and later $7,777 more.`;
          const [clause] = parseContract(text);
          const expected =
            value > BigInt(Number.MAX_SAFE_INTEGER)
              ? Number.MAX_SAFE_INTEGER
              : Number(value);
          expect(clause.isTrap).toBe(true);
          expect(clause.trapTitle).toBe(entry.title);
          expect(clause.exposureDollars).toBe(expected);
        },
      ),
      RUNS,
    );

    // No dollar amount: the type's positive default.
    for (const entry of TYPE_PHRASES) {
      const [clause] = parseContract(entry.phrase);
      const definition = TRAP_DEFINITIONS.find((d) => d.title === entry.title);
      expect(definition).toBeDefined();
      expect(Number.isInteger(definition!.defaultExposure)).toBe(true);
      expect(definition!.defaultExposure).toBeGreaterThan(0);
      expect(clause.exposureDollars).toBe(definition!.defaultExposure);
    }
  });
});

// ---------------------------------------------------------------------------
// Properties 9-12: resurrection
// ---------------------------------------------------------------------------

describe("resurrection properties", () => {
  it("Feature: clause-exhumer, Property 9: resurrection is pure", () => {
    // **Validates: Requirements 6.2**
    fc.assert(
      fc.property(clauseListArb, fc.nat(50), (clauses, pick) => {
        const snapshot = structuredClone(clauses);
        deepFreeze(clauses);
        const id = clauses.length > 0 ? clauses[pick % clauses.length].id : "clause-1";
        const one = resurrect(clauses, id);
        const all = resurrectAll(clauses);
        expect(clauses).toEqual(snapshot);
        expect(one).not.toBe(clauses);
        expect(all).not.toBe(clauses);
      }),
      RUNS,
    );
  });

  it("Feature: clause-exhumer, Property 10: resurrect flips exactly one target field", () => {
    // **Validates: Requirements 6.1, 6.3**
    fc.assert(
      fc.property(clauseListArb, fc.nat(50), (clauses, pick) => {
        const targets = clauses.filter((c) => c.isTrap && !c.isResurrected);
        if (targets.length === 0) return;
        const target = targets[pick % targets.length];
        const result = resurrect(clauses, target.id);
        expect(result).toHaveLength(clauses.length);
        result.forEach((clause, index) => {
          const original = clauses[index];
          if (original.id === target.id) {
            expect(clause).toEqual({ ...original, isResurrected: true });
          } else {
            expect(clause).toEqual(original);
          }
        });
      }),
      RUNS,
    );
  });

  it("Feature: clause-exhumer, Property 11: resurrect is a no-op for invalid or settled targets", () => {
    // **Validates: Requirements 6.4, 6.5**
    fc.assert(
      fc.property(clauseListArb, fc.nat(50), fc.string({ maxLength: 20 }), (clauses, pick, junk) => {
        const unknownId = `missing-${junk}`;
        expect(resurrect(clauses, unknownId)).toEqual(clauses);

        const nonTraps = clauses.filter((c) => !c.isTrap);
        if (nonTraps.length > 0) {
          const id = nonTraps[pick % nonTraps.length].id;
          expect(resurrect(clauses, id)).toEqual(clauses);
        }

        const settled = clauses.filter((c) => c.isTrap && c.isResurrected);
        if (settled.length > 0) {
          const id = settled[pick % settled.length].id;
          expect(resurrect(clauses, id)).toEqual(clauses);
        }
      }),
      RUNS,
    );
  });

  it("Feature: clause-exhumer, Property 12: resurrect-all resurrects every trap only", () => {
    // **Validates: Requirements 6.6**
    fc.assert(
      fc.property(clauseListArb, (clauses) => {
        const result = resurrectAll(clauses);
        expect(result).toHaveLength(clauses.length);
        result.forEach((clause, index) => {
          expect(clause.isResurrected).toBe(clauses[index].isTrap);
          expect({ ...clause, isResurrected: false }).toEqual({
            ...clauses[index],
            isResurrected: false,
          });
        });
      }),
      RUNS,
    );
  });
});

// ---------------------------------------------------------------------------
// Properties 13-16: score and risk totals
// ---------------------------------------------------------------------------

describe("score and risk properties", () => {
  it("Feature: clause-exhumer, Property 13: survival score is an integer in [0, 100]", () => {
    // **Validates: Requirements 7.5, 11.3**
    fc.assert(
      fc.property(clauseListArb, (clauses) => {
        const score = survivalScore(clauses);
        expect(Number.isInteger(score)).toBe(true);
        expect(score).toBeGreaterThanOrEqual(0);
        expect(score).toBeLessThanOrEqual(100);
      }),
      RUNS,
    );
  });

  it("Feature: clause-exhumer, Property 14: score endpoints", () => {
    // **Validates: Requirements 7.2, 7.3**
    fc.assert(
      fc.property(contractInput, contractWithTrap, (text, trapText) => {
        const noTraps = parseContract(text).filter((clause) => !clause.isTrap);
        expect(survivalScore(noTraps)).toBe(100);

        const fresh = parseContract(trapText);
        expect(fresh.some((clause) => clause.isTrap)).toBe(true);
        expect(survivalScore(fresh)).toBe(0);
      }),
      RUNS,
    );
  });

  it("Feature: clause-exhumer, Property 15: resurrect-all yields a perfect score", () => {
    // **Validates: Requirements 7.4, 11.4**
    let sawTraps = false;
    fc.assert(
      fc.property(contractInput, (text) => {
        const clauses = parseContract(text);
        if (clauses.some((clause) => clause.isTrap)) sawTraps = true;
        expect(survivalScore(resurrectAll(clauses))).toBe(100);
      }),
      RUNS,
    );
    expect(sawTraps).toBe(true);
  });

  it("Feature: clause-exhumer, Property 16: risk total and remaining-trap count", () => {
    // **Validates: Requirements 8.1, 8.2, 8.3**
    fc.assert(
      fc.property(clauseListArb, (clauses) => {
        const traps = clauses.filter((c) => c.isTrap);
        const resurrected = traps.filter((c) => c.isResurrected);
        const expectedRisk = resurrected.reduce((sum, c) => sum + c.exposureDollars, 0);
        expect(dollarRiskNeutralized(clauses)).toBe(expectedRisk);
        if (resurrected.length === 0) expect(dollarRiskNeutralized(clauses)).toBe(0);
        expect(unresurrectedTrapCount(clauses) + resurrected.length).toBe(traps.length);
      }),
      RUNS,
    );
  });
});

// ---------------------------------------------------------------------------
// Properties 17-18: audit hash
// ---------------------------------------------------------------------------

describe("audit hash properties", () => {
  it("Feature: clause-exhumer, Property 17: audit hash is well-formed and deterministic", async () => {
    // **Validates: Requirements 9.1, 9.2, 9.3**
    await fc.assert(
      fc.asyncProperty(contractInput, resurrectionMask, async (text, mask) => {
        const clauses = applyMask(parseContract(text), mask);
        const first = await auditHash(text, clauses);
        const second = await auditHash(text, structuredClone(clauses));
        expect(first).toMatch(/^[0-9a-f]{64}$/);
        expect(second).toBe(first);
      }),
      RUNS,
    );
  });

  it("Feature: clause-exhumer, Property 18: audit hash is sensitive to resurrection state", async () => {
    // **Validates: Requirements 9.4**
    await fc.assert(
      fc.asyncProperty(contractWithTrap, fc.nat(50), async (text, pick) => {
        const clauses = parseContract(text);
        const traps = clauses.filter((c) => c.isTrap);
        expect(traps.length).toBeGreaterThan(0);
        const target = traps[pick % traps.length];
        const before = await auditHash(text, clauses);
        const after = await auditHash(text, resurrect(clauses, target.id));
        expect(after).not.toBe(before);
      }),
      RUNS,
    );
  });
});

// ---------------------------------------------------------------------------
// Property 19: clean Markdown
// ---------------------------------------------------------------------------

describe("markdown properties", () => {
  it("Feature: clause-exhumer, Property 19: clean Markdown structure and substitution", () => {
    // **Validates: Requirements 10.1, 10.2, 10.3, 10.4, 10.5**
    const title = fc.string({ maxLength: 40 }).map((t) => t.replace(/[\r\n]/g, " "));
    fc.assert(
      fc.property(title, clauseListArb, (heading, clauses) => {
        const markdown = cleanContractMarkdown(heading, clauses);
        expect(cleanContractMarkdown(heading, structuredClone(clauses))).toBe(markdown);

        const blocks = markdown.split("\n\n");
        expect(blocks[0]).toBe(`# ${heading}`);
        expect(markdown.split("\n")[0]).toBe(`# ${heading}`);
        expect(blocks.slice(1)).toEqual(
          clauses.map((clause: Clause) =>
            clause.isTrap && clause.isResurrected
              ? (clause.counterRedline as string)
              : clause.text,
          ),
        );
      }),
      RUNS,
    );
  });
});

// ---------------------------------------------------------------------------
// Example tests
// ---------------------------------------------------------------------------

describe("sample contracts", () => {
  const parsed = SAMPLES.map((sample) => parseContract(sample.text));

  it("exports three samples with the required titles and labels", () => {
    expect(SAMPLES).toHaveLength(3);
    expect(SAMPLES.map((s) => s.title)).toEqual([
      "01 // PREDATORY SAAS VENDOR MSA ($48,000 LIABILITY TRAP)",
      "02 // FREELANCE WORK-FOR-HIRE IP GRAB CONTRACT",
      "03 // AGENCY NET-90 & 5-YEAR NON-COMPETE AGREEMENT",
    ]);
    expect(SAMPLES.map((s) => s.shortLabel)).toEqual([
      "01 // SAAS MSA",
      "02 // IP GRAB",
      "03 // NET-90",
    ]);
    expect(new Set(SAMPLES.map((s) => s.id)).size).toBe(3);
  });

  it("each sample has at least 6 clauses, 1 trap, and 2 non-traps", () => {
    for (const clauses of parsed) {
      expect(clauses.length).toBeGreaterThanOrEqual(6);
      expect(clauses.filter((c) => c.isTrap).length).toBeGreaterThanOrEqual(1);
      expect(clauses.filter((c) => !c.isTrap).length).toBeGreaterThanOrEqual(2);
    }
  });

  it("sample 1 has an Uncapped Indemnification trap exposing 48000", () => {
    expect(
      parsed[0].some(
        (c) => c.trapTitle === "Uncapped Indemnification" && c.exposureDollars === 48000,
      ),
    ).toBe(true);
  });

  it("sample 2 has a Unilateral IP Assignment trap", () => {
    expect(parsed[1].some((c) => c.trapTitle === "Unilateral IP Assignment")).toBe(true);
  });

  it("sample 3 has Net-90 and Perpetual Non-Compete traps", () => {
    const titles = parsed[2].map((c) => c.trapTitle);
    expect(titles).toContain("Net-90 Payment Delay");
    expect(titles).toContain("Perpetual Non-Compete");
  });

  it("all six trap types are detected across the samples", () => {
    const detected = new Set(parsed.flat().map((c) => c.trapTitle).filter(Boolean));
    for (const definition of TRAP_DEFINITIONS) {
      expect(detected.has(definition.title)).toBe(true);
    }
    expect(TRAP_DEFINITIONS).toHaveLength(6);
  });
});

describe("engine edge cases", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("rounds 2/3 up to 67 (CRITICAL + HIGH, CRITICAL resurrected)", () => {
    const clauses = parseContract(
      `${TYPE_PHRASES[1].phrase}\n\n${TYPE_PHRASES[3].phrase}`,
    );
    expect(clauses.map((c) => c.severity)).toEqual(["CRITICAL", "HIGH"]);
    expect(survivalScore(resurrect(clauses, "clause-1"))).toBe(67);
  });

  it("clamps an overflowing dollar amount to Number.MAX_SAFE_INTEGER", () => {
    const [clause] = parseContract(
      `${TYPE_PHRASES[1].phrase} Liability is $99999999999999999999999.`,
    );
    expect(clause.exposureDollars).toBe(Number.MAX_SAFE_INTEGER);
  });

  it("keeps whole dollars from commas and discards decimals", () => {
    const [a] = parseContract(`${TYPE_PHRASES[1].phrase} Fee $48,000.`);
    const [b] = parseContract(`${TYPE_PHRASES[1].phrase} Fee $1,250.75.`);
    expect(a.exposureDollars).toBe(48000);
    expect(b.exposureDollars).toBe(1250);
  });

  it("gives a zero-valued dollar amount an exposure of 0 (Requirement 5.1)", () => {
    const [clause] = parseContract(`${TYPE_PHRASES[1].phrase} Fee $0.`);
    expect(clause.isTrap).toBe(true);
    expect(clause.exposureDollars).toBe(0);
  });

  it("returns an empty list for empty and whitespace-only input", () => {
    expect(parseContract("")).toEqual([]);
    expect(parseContract(" \n\t\r\n \n")).toEqual([]);
  });

  it("scores 100 for an empty list and no traps", () => {
    expect(survivalScore([])).toBe(100);
  });

  it("rejects auditHash when crypto.subtle is unavailable", async () => {
    vi.stubGlobal("crypto", {});
    await expect(auditHash("text", [])).rejects.toThrow(/Web Crypto is unavailable/);
  });
});
