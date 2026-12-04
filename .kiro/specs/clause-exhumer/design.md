# Design Document

## Overview

Clause-Exhumer is a static, client-only Next.js 16 app. A deterministic, pure TypeScript engine in `lib/exhumer.ts` parses contract text into clauses, flags six trap types, estimates dollar exposure, computes a 0–100 Survival Score, totals neutralized dollar risk, computes a SHA-256 audit hash, and renders clean Markdown. The sample contracts live in `lib/samples.ts`. A fast-check suite in `tests/exhumer.pbt.test.ts` validates the engine. The UI in `app/` and `components/` is a thin, presentational layer: it owns React state and animation but delegates every computation to the engine.

The design satisfies the project steering rules: static export only (no backend, no API keys, no login), all parsing / score math / hashing confined to `lib/`, all UI components under `components/` (except `app/layout.tsx` and `app/page.tsx`), and the 2027 Squarespace Circle design system.

### Technology verification (open items resolved)

These findings come from the Next.js 16.5 docs bundled in `node_modules/next/dist/docs/` and from probing the installed toolchain. They resolve the open items the requirements phase flagged.

1. **Static export vs. `cacheComponents` / `partialPrefetching` — INCOMPATIBLE.** `node_modules/next/dist/docs/app/guides/static-exports.md` states under "With Cache Components" that Cache Components and Partial Prefetching are not supported with static exports and must be disabled when using `output: 'export'`. `partialPrefetching` additionally requires `cacheComponents` (per `partialPrefetching.md`, config validation throws without it). Therefore the current `next.config.ts` options `cacheComponents: true` and `partialPrefetching: true` are incompatible with `output: 'export'` and **both must be removed**. This is exactly the case Requirement 1.4 anticipates: the retained options break the export build, so `Build_Config` omits them and records the incompatibility in a code comment. Only the turbopack `"*.css"` rule from criterion 3 is retained. See the Build Configuration section.
2. **Fonts.** Orbitron, Work Sans, and Kode Mono are all present in this version's `next/font/google` data as variable fonts with the `latin` subset (confirmed against `node_modules/next/dist/compiled/@next/font/dist/google/font-data.json`). `next/font` self-hosts: it downloads the font files at build time and serves them from the site's own origin, so the exported site makes no runtime request to Google (Req 13.3, 30.4). The build machine does need network access to Google Fonts during `npm run build`.
3. **Client components.** `next/font/google` must be called from a Server Component, so `app/layout.tsx` stays a Server Component and loads the fonts. Every interactive piece (timer, ECG, cards, archive bar, vital signs, export button) is a Client Component marked with `'use client'` at the top of the file (per `use-client.md`). `app/page.tsx` is a Client Component because it owns the live contract state. This is fully compatible with `output: 'export'`: client components are prerendered to HTML at build time and hydrate in the browser.
4. **Web Crypto.** The installed Node is v24.19.0, which exposes `globalThis.crypto.subtle.digest` (verified by probe). Vitest 5.1.2 runs on Node ^22.12 || ^24, so the hash properties run in the Node test environment with no polyfill. In the browser, `crypto.subtle` is available only in a secure context (HTTPS or `localhost`); when it is absent the engine rejects and the UI shows the fallback message (Req 9.6, 27.6).
5. **Vitest config.** A `vitest.config.ts` at the repo root uses `defineConfig` from `vitest/config`, sets `test.environment` to `'node'` and `test.include` to `['tests/**/*.test.ts']`. `package.json` gets `"test": "vitest run"` (single-run mode).

### Score-rounding behavior (open item 1, confirmed)

Requirement 7.1 fixes the formula `round(resurrectedWeight / totalWeight × 100)` with round-half-up. A consequence: when `totalWeight` is large, resurrecting all-but-one HIGH trap can round to 100 while one trap remains unresurrected. The design **keeps the formula as specified** and does not substitute `Math.floor`. The rationale: the Survival Score is a severity-weighted progress percentage, and the requirements deliberately decouple "visual danger state" from the rounded score. Every danger signal in the UI — the Score color (Req 25.4/25.5), the ECG waveform and color (Req 17.2/17.3), and the "RESURRECT ALL TRAPS" enabled state (Req 28.4) — is driven by the **count of unresurrected traps**, not by the score. So a contract showing 100 can still render Blood Crimson vitals with a live "RESURRECT ALL TRAPS" button while any trap remains. The score answers "how much weighted risk have I cleared"; the colors answer "are any traps still buried". This document records the behavior explicitly so it is not mistaken for a defect; the `round` helper implements round-half-up so the 2/3 → 67 example in Req 7.1 holds.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│ app/layout.tsx  (Server Component)                            │
│  • next/font/google: Orbitron, Work Sans, Kode Mono → vars    │
│  • <html>/<body> archival-black theme, Work Sans default      │
│  • renders <CRTOverlay/> (fixed, pointer-events:none)         │
│  • metadata.title = "CLAUSE-EXHUMER"                          │
└───────────────┬───────────────────────────────────────────────┘
                │ children
┌───────────────▼───────────────────────────────────────────────┐
│ app/page.tsx  ('use client')  — Exhumer_Page                   │
│  state: title, contractText, clauses                           │
│  derived (via engine): unresurrectedTrapCount                  │
│  ┌──────────────────────────────────────────────────────────┐ │
│  │ <Header clauses title contractText/>                      │ │
│  │   Ghost headline · OSD timer · ECG line · Export button   │ │
│  ├──────────────────────────────────────────────────────────┤ │
│  │ <ArchiveBar current onLoadSample onExhumeCustom/>         │ │
│  ├───────────────────────┬──────────────────────────────────┤ │
│  │ <ClauseStream>        │ <VitalSignsStage>  (sticky)       │ │
│  │   <ClauseCard/> × N   │   score · risk · cert · PBT badge │ │
│  │   (65%)               │   · RESURRECT ALL  (35%)          │ │
│  └───────────────────────┴──────────────────────────────────┘ │
└───────────────┬───────────────────────────────────────────────┘
                │ imports only (no logic in UI)
   ┌────────────▼────────────┐        ┌────────────────────────┐
   │ lib/exhumer.ts          │        │ lib/samples.ts         │
   │  parseContract          │        │  SAMPLES: Sample[3]    │
   │  resurrect / resurrectAll│       │  (embedded strings)    │
   │  survivalScore          │        └────────────────────────┘
   │  dollarRiskNeutralized  │
   │  unresurrectedTrapCount │        ┌────────────────────────┐
   │  auditHash (async)      │◄───────│ tests/exhumer.pbt.test │
   │  cleanContractMarkdown  │        │  fast-check, 500 runs  │
   │  TRAP_DEFINITIONS       │        └────────────────────────┘
   └─────────────────────────┘
```

Data flows one way: user events in the UI call engine functions, which return **new** clause lists; `page.tsx` stores the returned list in state; children re-render from props. The engine never mutates its inputs and never touches the DOM, the clock, randomness, or the network.

### File inventory

| File | Type | Responsibility |
| --- | --- | --- |
| `next.config.ts` | config | `output:'export'`, `images:{unoptimized:true}`, turbopack css rule; comment on omitted options |
| `vitest.config.ts` | config | Node env, include `tests/**/*.test.ts` |
| `lib/exhumer.ts` | engine | parsing, detection, exposure, resurrection, score, risk, hash, markdown |
| `lib/samples.ts` | data | three embedded sample contracts |
| `tests/exhumer.pbt.test.ts` | test | fast-check property suite (500 runs) + example tests |
| `app/layout.tsx` | Server Component | fonts, theme, CRT overlay, metadata |
| `app/globals.css` | styles | Tailwind import, theme tokens, CRT/animation CSS |
| `app/page.tsx` | Client Component | state owner, layout composition |
| `components/CRTOverlay.tsx` | Client/Server | scanline + grain layer |
| `components/Header.tsx` | Client Component | ghost headline, OSD timer, ECG line, export button |
| `components/OSDTimer.tsx` | Client Component | REC ● HH:MM:SS |
| `components/ECGLine.tsx` | Client Component | Framer Motion heartbeat SVG |
| `components/ExportButton.tsx` | Client Component | download clean Markdown |
| `components/ArchiveBar.tsx` | Client Component | sample buttons + paste drawer |
| `components/ClauseStream.tsx` | Client Component | list of clause cards + empty notice |
| `components/ClauseCard.tsx` | Client Component | per-clause framed card, trap/safe states |
| `components/VitalSignsStage.tsx` | Client Component | score, risk, certificate, PBT badge, resurrect-all |
| `components/ScoreDisplay.tsx` | Client Component | animated survival score |
| `components/CertificateDisplay.tsx` | Client Component | async SHA-256 panel |

## Data Models

All domain types are defined in `lib/exhumer.ts` and imported by the UI; the UI defines no domain types of its own.

### `Clause` and `ClauseList`

The core record produced by the engine. The UI renders these and passes them back into engine functions unchanged.

```ts
export type Severity = "CRITICAL" | "HIGH";

export type TrapTitle =
  | "Unilateral IP Assignment"
  | "Uncapped Indemnification"
  | "Silent Auto-Renewal"
  | "Net-90 Payment Delay"
  | "Perpetual Non-Compete"
  | "Unilateral Termination";

export interface Clause {
  id: string;                      // "clause-N", 1-based position (Req 3.5)
  text: string;                    // trimmed segment (Req 3.4)
  isTrap: boolean;                 // Req 4.1
  trapTitle: TrapTitle | null;     // name of classified type, else null (Req 4.4, 4.8)
  severity: Severity | null;       // CRITICAL|HIGH for traps, else null (Req 4.5, 4.6, 4.8)
  plainEnglishWarning: string | null; // non-empty for traps, else null (Req 4.7, 4.8)
  exposureDollars: number;         // whole, non-negative; 0 for non-traps (Req 5)
  counterRedline: string | null;   // non-empty for traps, else null (Req 4.7, 4.8)
  isResurrected: boolean;          // false on fresh parse (Req 3.9)
}

export type ClauseList = Clause[];
```

Field invariants (enforced by the engine, checked by Property 5): `isTrap === true` ⇒ `trapTitle`, `severity`, `plainEnglishWarning`, `counterRedline` all non-null and `exposureDollars > 0`; `isTrap === false` ⇒ those four fields null and `exposureDollars === 0`.

### `Sample`

The embedded sample-contract record exported by `lib/samples.ts`.

```ts
export interface Sample {
  id: string;         // stable unique id (Req 2.1)
  title: string;      // full title shown above the stream (Req 2.2)
  shortLabel: string; // archive-bar button label (Req 2.3)
  text: string;       // embedded Contract_Text string constant (Req 2.9)
}
```

### `TrapDefinition`

The internal detection record (one per trap type, ordered by Trap_Order). Not exported to the UI; it drives classification, severity, default exposure, warning, and redline. Its shape is given in the Trap definitions subsection below.

### Derived values (not stored)

The Survival Score, Dollar Risk Neutralized, unresurrected-trap count, audit hash, and clean Markdown are **computed on demand** by engine functions from a `ClauseList` (and, for the hash and Markdown, a `contractText` or `title`). They are never persisted as fields, which keeps the `ClauseList` the single source of truth and guarantees the determinism properties.

## Components and Interfaces

### Trap definitions (the single source of truth for detection)

`TRAP_DEFINITIONS` is an ordered array (index = Trap_Order, Req 4.2). Each entry carries its title, severity, case-insensitive detection patterns, default exposure (a positive integer, Req 5.3), plain-English warning, and counter-redline. Detection iterates this array in order and returns the first match, which resolves multi-match clauses deterministically.

```ts
interface TrapDefinition {
  title: TrapTitle;
  severity: Severity;              // CRITICAL for IP/Indemnification/Non-Compete; HIGH otherwise
  patterns: RegExp[];              // all constructed with the "i" flag
  defaultExposure: number;         // positive integer
  plainEnglishWarning: string;     // non-empty
  counterRedline: string;          // non-empty
}

export const TRAP_DEFINITIONS: readonly TrapDefinition[] = [
  // 1 Unilateral IP Assignment    — CRITICAL — e.g. /all (intellectual property|work product).*assign|assigns?.*all.*(ip|intellectual property)|pre-existing (ip|intellectual property)/i
  // 2 Uncapped Indemnification    — CRITICAL — e.g. /indemnify|defend and hold harmless|without (any )?cap|unlimited liability/i
  // 3 Silent Auto-Renewal        — HIGH     — e.g. /automatically renew|auto-renew|renews? without notice|\b\d{2,}\s*days'? (prior )?notice/i
  // 4 Net-90 Payment Delay       — HIGH     — e.g. /net[-\s]?(9\d|[1-9]\d{2,})|payment.*due.*\b(9\d|1\d\d)\s*days/i
  // 5 Perpetual Non-Compete      — CRITICAL — e.g. /non-?compete|shall not compete|solicit.*(clients|customers)|perpetual|\b([2-9]|\d{2,})\s*year/i
  // 6 Unilateral Termination     — HIGH     — e.g. /terminate.*(at (its )?sole discretion|at will|without cause|without notice)/i
];
```

Severity map (Req 4.5/4.6): CRITICAL → IP Assignment, Indemnification, Non-Compete; HIGH → Auto-Renewal, Net-90, Termination. `Severity_Weight` is 2 for CRITICAL, 1 for HIGH (Req 7.1).

### Engine public interface

```ts
// Req 3 — parse. Never throws for any string input.
export function parseContract(contractText: string): ClauseList;

// Req 6 — resurrection. Pure; returns a new list, inputs untouched.
export function resurrect(clauses: ClauseList, id: string): ClauseList;
export function resurrectAll(clauses: ClauseList): ClauseList;

// Req 7 / 8 — aggregates.
export function survivalScore(clauses: ClauseList): number;        // integer 0..100
export function dollarRiskNeutralized(clauses: ClauseList): number;
export function unresurrectedTrapCount(clauses: ClauseList): number;

// Req 9 — audit hash (async, Web Crypto).
export function auditHash(contractText: string, clauses: ClauseList): Promise<string>;

// Req 10 — export.
export function cleanContractMarkdown(title: string, clauses: ClauseList): string;
```

#### `parseContract` algorithm (Req 3)

1. Normalize line endings: replace `\r\n` and `\r` with `\n` (Req 3.1).
2. Split on `Clause_Boundary` = one or more lines containing only whitespace: `split(/\n[ \t]*(?:\n[ \t]*)*\n/)` after a pass that also handles leading/trailing boundaries. Implementation: split on `/\n\s*\n/` on the LF-normalized text, which treats a run of blank lines as a single boundary (Req 3.2).
3. Trim each segment; drop segments that are empty after trimming (Req 3.3, 3.6 — whitespace-only input yields `[]`).
4. For each surviving segment at 0-based index `i`, build a `Clause` with `id = "clause-" + (i+1)` (Req 3.4, 3.5), `text` = trimmed segment, `isResurrected = false` (Req 3.9), then classify it (below).
5. Wrap the body in nothing that can throw: the function takes `string`; callers that might pass non-strings are not part of the typed contract, but the implementation coerces defensively so arbitrary fast-check strings never throw (Req 3.7).

Classification per segment:
- Test each `TrapDefinition.patterns` in Trap_Order; first definition with any matching pattern wins (Req 4.1, 4.2, 4.3).
- Trap: set `isTrap=true`, `trapTitle`, `severity`, `plainEnglishWarning`, `counterRedline` from the definition (Req 4.4, 4.7); set `exposureDollars` from the first `Dollar_Amount` in the text, else the definition's `defaultExposure` (Req 5.1, 5.2).
- Non-trap: `isTrap=false`; `trapTitle/severity/plainEnglishWarning/counterRedline = null`; `exposureDollars = 0` (Req 4.8, 5.4).

Dollar extraction (Req 5.1, 5.5): match `/\$\d{1,3}(?:,\d{3})*(?:\.\d+)?|\$\d+(?:\.\d+)?/`, take the first match, strip `$` and commas, drop any `.` fraction, parse as integer; clamp to `Number.MAX_SAFE_INTEGER` if it exceeds that.

#### `resurrect` / `resurrectAll` (Req 6)

Both map over the input and return a new array of new clause objects (shallow copies via spread). `resurrect(clauses, id)` sets `isResurrected=true` only on the clause whose `id` matches **and** whose `isTrap` is true and that is not already resurrected; otherwise it returns a structurally-equal new list (Req 6.1, 6.3, 6.4, 6.5). `resurrectAll` sets `isResurrected=true` on every trap and leaves non-traps `false` (Req 6.6). Neither mutates the input list or its elements (Req 6.2).

#### `survivalScore` (Req 7)

```
totalWeight       = Σ weight(c) for c where c.isTrap
resurrectedWeight = Σ weight(c) for c where c.isTrap && c.isResurrected
score = totalWeight === 0 ? 100 : roundHalfUp(resurrectedWeight / totalWeight * 100)
```
`weight(CRITICAL)=2`, `weight(HIGH)=1`. `roundHalfUp(x) = Math.floor(x + 0.5)`. Result is always an integer in [0,100] (Req 7.5): the ratio is in [0,1], times 100 in [0,100], and round-half-up of a value in [0,100] stays in [0,100]. Zero traps → 100 (Req 7.2); traps with none resurrected → `roundHalfUp(0)=0` (Req 7.3); all resurrected → `resurrectedWeight===totalWeight` → `roundHalfUp(100)=100` (Req 7.4).

#### `dollarRiskNeutralized` / `unresurrectedTrapCount` (Req 8)

Sum of `exposureDollars` over resurrected traps (0 when none resurrected); count of traps with `isResurrected===false`.

#### `auditHash` (Req 9)

```ts
const subtle = globalThis.crypto?.subtle;            // Req 9.5
if (!subtle) throw/reject Error("Web Crypto is unavailable ...");  // Req 9.6
const canonical = contractText + "\u0000" +
  clauses.map(c => `${c.id}:${c.isResurrected}`).join("\u0000");  // Req 9.1
const bytes = new TextEncoder().encode(canonical);
const digest = await subtle.digest("SHA-256", bytes);
return [...new Uint8Array(digest)]
  .map(b => b.toString(16).padStart(2, "0")).join("");            // Req 9.2 (64 lowercase hex)
```
Because the canonical string includes every clause's `id` and `isResurrected`, flipping any `isResurrected` changes the input and therefore the digest (Req 9.4); deep-equal inputs produce byte-identical canonical strings and therefore the same hash (Req 9.3). The `\u0000` separator prevents adjacent fields from colliding.

#### `cleanContractMarkdown` (Req 10)

First line `"# " + title` (Req 10.1). Then, for each clause in order, the body text is `counterRedline` if the clause is a resurrected trap, else the original `text` (Req 10.3, 10.4); blocks are joined with `"\n\n"` so exactly one blank line separates consecutive clauses (Req 10.2). Pure and deterministic (Req 10.5).

### Sample library (`lib/samples.ts`)

```ts
export interface Sample { id: string; title: string; shortLabel: string; text: string; }
export const SAMPLES: readonly Sample[]; // exactly three (Req 2.1)
```

Titles and short labels are fixed by Req 2.2/2.3. Each sample's `text` is an embedded multi-line string constant (Req 2.9) authored so that `parseContract` yields ≥6 clauses with ≥1 trap and ≥2 non-traps (Req 2.4). Sample 1 contains an indemnification clause with `$48,000`, giving `exposureDollars = 48000` (Req 2.5). Sample 2 contains a unilateral IP-assignment clause (Req 2.6). Sample 3 contains a Net-90 clause and a multi-year non-compete (Req 2.7). Across the three samples every one of the six trap types is triggered at least once (Req 2.8). These facts are pinned by example unit tests.

### UI components

All interactive components start with `'use client'`. Shared design primitives (the `Frame` style, color tokens, fonts) live as Tailwind utility strings and CSS variables; there is no logic in the UI beyond calling the engine and animating.

**`CRTOverlay`** (Req 13) — a `fixed inset-0 z-50 pointer-events-none` layer with `aria-hidden="true"` and `opacity ≤ 0.15`. Scanlines and grain are pure CSS (`repeating-linear-gradient` for scanlines; an inline SVG `feTurbulence` data URI or a CSS radial-gradient noise for grain) — no external image requests (Req 13.3). This is the only place gradients are allowed (Req 14.3).

**`Header`** (Req 15–18) — the only `h1` on the page is the Ghost headline: a positioned front layer in Bone White with a duplicate back layer offset 2–6px at opacity ≤ 0.35, the back layer `aria-hidden="true"` (Req 15). Hosts `OSDTimer`, `ECGLine`, `ExportButton`. Receives `clauses`, `title`, `contractText` as props.

**`OSDTimer`** (Req 16) — prerenders `REC ● 00:00:00` so the static build shows `00:00:00` (Req 16.2). On mount, a `useEffect` records the mount time and a 1s interval updates elapsed `HH:MM:SS`, zero-padded (Req 16.3, 16.4). The `●` blinks on a 1s cycle (500ms on/off) via CSS animation; `useReducedMotion()` (framer-motion) or a `prefers-reduced-motion` media check renders the dot steady while the time keeps updating (Req 16.5, 16.6). "REC ●" is Blood Crimson, Kode Mono (Req 16.1, 14.6).

**`ECGLine`** (Req 17) — a framer-motion `motion.path` animating `pathLength` 0→1 on a loop. `unresurrectedTrapCount(clauses) > 0` → jagged path stroked Blood Crimson with label "VITALS CRITICAL"; `=== 0` → steady path stroked Electric Mint with label "VITALS STABLE" (Req 17.2, 17.3, 17.5). Switching the count across zero swaps path+color within 1s via the animated transition (Req 17.4). Reduced motion renders the fully-drawn path with no `pathLength` animation (Req 17.6).

**`ExportButton`** (Req 18) — a Frame button "EXPORT CLEAN CONTRACT (.MD)". On activate it calls `cleanContractMarkdown(title, clauses)`, builds a `Blob` with type `text/markdown`, and triggers a download named `clause-exhumer-clean-contract.md` via an object URL — no network (Req 18.2, 18.3). Disabled when `clauses.length === 0` (Req 18.4).

**`ArchiveBar`** (Req 19, 20) — three Frame sample buttons (`01 // SAAS MSA`, `02 // IP GRAB`, `03 // NET-90`) and a `PASTE CUSTOM CONTRACT` toggle (Req 19.1). The current sample button carries `aria-pressed="true"` and a visible active state; others `aria-pressed="false"` (Req 19.5); when a custom contract is active, all sample buttons are `aria-pressed="false"` (Req 20.5). The toggle opens the `Paste_Drawer` with `aria-expanded` reflecting state (Req 20.1, 20.2). The drawer has a labeled `textarea` (`maxLength={100000}`) and an `EXHUME CONTRACT` button (Req 20.3). Submitting non-whitespace text calls up to `page.tsx` to parse the text, set the title to `CUSTOM CONTRACT`, and close the drawer (Req 20.4, 20.6); whitespace-only input shows `PASTE CONTRACT TEXT TO EXHUME` and leaves state unchanged (Req 20.7). All contract text is rendered as React text children, never `dangerouslySetInnerHTML`, so markup is shown literally (Req 20.8).

**`ClauseStream`** (Req 22) — renders one `ClauseCard` per clause in order. When `clauses` contains zero traps it shows the notice `NO BURIED TRAPS DETECTED` above the first card (Req 22.4). On a Desktop viewport it is the 65% left column; it scrolls while the vital-signs column is sticky (Req 21.1, 21.2).

**`ClauseCard`** (Req 22, 23, 24) — a Frame showing the 1-based clause number zero-padded ≥2 digits in Kode Mono (Req 22.2). Non-trap: Bone-White-at-reduced-opacity border, no animation, shows `text` (Req 22.3). Unresurrected trap: Blood Crimson border; shows `trapTitle`, `severity`, original `text`, `plainEnglishWarning`, an exposure badge formatted as USD with comma grouping and no decimals via `Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0})` (Req 23.3), a looping framer-motion VHS glitch shifting the card ≤3px horizontally, and a `RESURRECT CLAUSE` button (Req 23.1–23.5). Activating it calls `resurrect(clauses, id)` up in `page.tsx` (Req 24.1), then plays a ≤700ms flip about the vertical axis (`rotateY`) (Req 24.2); the resurrected card has an Electric Mint border, shows `counterRedline` in place of `text`, and a `RESURRECTED` label replacing the button (Req 24.3, 24.4). Reduced motion drops the VHS glitch (Req 23.6) and the flip (Req 24.5).

**`VitalSignsStage`** (Req 21, 25, 26, 28) — a Frame headed `VITAL SIGNS` (Orbitron). The 35% sticky right column (`top-6`) on desktop, stacked above the stream below 1024px (Req 21.1–21.3). Contains `ScoreDisplay`, the Dollar Risk Neutralized figure (`DOLLAR RISK NEUTRALIZED` label + `dollarRiskNeutralized(clauses)` as USD, Kode Mono, Req 26), `CertificateDisplay`, a Frame badge `fast-check PBT VERIFIED` (Req 28.1), and a `RESURRECT ALL TRAPS` button that calls `resurrectAll(clauses)` and is disabled when `unresurrectedTrapCount(clauses) === 0` (Req 28.2–28.4).

**`ScoreDisplay`** (Req 25) — shows `survivalScore(clauses)` as an integer in Kode Mono (Req 25.2). On change, framer-motion `animate()` counts from the previous value to the new value within 1000ms and lands exactly on the new integer (Req 25.3). Color is Blood Crimson while `unresurrectedTrapCount > 0`, Electric Mint when `=== 0` (Req 25.4, 25.5) — note this is count-driven, per the rounding discussion above. Reduced motion shows the new value immediately (Req 25.6).

**`CertificateDisplay`** (Req 27) — shows `SHA-256 CERTIFICATE` and the hash. A `useEffect` keyed on `contractText` + a serialized `isResurrected` signature calls `auditHash`; while pending it shows `COMPUTING…` (Req 27.2, 27.3). A monotonically increasing request id (captured per effect run) guards against out-of-order resolution so only the latest state's hash is displayed (Req 27.4). The 64-char hash is wrapped with `break-all` inside the Frame so it stays contained at ≥320px (Req 27.5). If `auditHash` rejects, it shows `HASH UNAVAILABLE: WEB CRYPTO REQUIRES A SECURE CONTEXT` (Req 27.6).

### Page state (`app/page.tsx`)

```ts
const [title, setTitle] = useState(SAMPLES[0].title);
const [contractText, setContractText] = useState(SAMPLES[0].text);
const [clauses, setClauses] = useState<ClauseList>(() => parseContract(SAMPLES[0].text));
```
Initial render loads sample 1 (Req 19.2). `loadSample(i)` sets title/text and `parseContract`s fresh (all unresurrected, Req 19.3). `exhumeCustom(text)` sets title `CUSTOM CONTRACT`, stores text, and parses (Req 20.4). `onResurrect(id)` → `setClauses(resurrect(clauses, id))`; `onResurrectAll()` → `setClauses(resurrectAll(clauses))`. The current title renders above the stream (Req 19.4). Derived values are computed by calling engine functions during render; no math lives in the component.

### Design-system tokens (Req 12, 14)

`app/globals.css` defines CSS variables and a Tailwind `@theme` mapping: `--color-archival-black:#08090C`, `--color-bone-white:#F3F2EE`, `--color-blood-crimson:#FF2E2E`, `--color-electric-mint:#00E676`, and `--font-display/-editorial/-osd` bound to the three `next/font` variables. The body background is Archival Black and text Bone White regardless of OS color scheme — the create-next-app `@media (prefers-color-scheme: dark)` block and the light/dark tokens are removed (Req 12.3). Work Sans is the default body font (Req 12.2). The `Frame` style is the utility string `border-2 border-solid border-[var(--color-bone-white)]/… rounded-none shadow-[4px_4px_0px_0px_rgba(255,255,255,0.12)]` (Req 14.1). Colors are restricted to the four tokens plus white/Bone White at reduced opacity (Req 14.2); gradients appear only in the CRT overlay (Req 14.3). Fonts are applied by role: Orbitron for the headline and section headings (Req 14.4), Work Sans for clause/warning/redline/body copy (Req 14.5), Kode Mono for the timer, clause numbers, score, dollar figures, and hash (Req 14.6).

### Build configuration (`next.config.ts`, Req 1)

```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",               // Req 1.1 — static site to out/
  images: { unoptimized: true },  // Req 1.2 — no image optimization server
  // Req 1.4: `cacheComponents: true` and `partialPrefetching: true` are OMITTED.
  // Next.js 16.5 static-exports guide: Cache Components and Partial Prefetching
  // are not supported with `output: "export"` and must be disabled; and
  // `partialPrefetching` requires `cacheComponents`, which export mode forbids.
  // Keeping either makes `next build` fail under export, so both are removed.
  turbopack: {                    // Req 1.3 — retained; compatible with export
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
};

export default nextConfig;
```
`npm run build` then emits `out/index.html` with the prerendered page and `CLAUSE-EXHUMER` headline (Req 1.5, 30.3), all static assets, no server runtime (Req 1.6).

### Vitest configuration (`vitest.config.ts`, Req 11)

```ts
import { defineConfig } from "vitest/config";
export default defineConfig({
  test: { environment: "node", include: ["tests/**/*.test.ts"] },  // Req 11.1
});
```
`package.json` gains `"test": "vitest run"` (Req 11.2). The suite imports from `lib/` via the `@/` alias or a relative path.

## Error Handling

| Condition | Handling | Requirement |
| --- | --- | --- |
| Arbitrary / malformed contract text | `parseContract` coerces to string and never throws; empty/whitespace → `[]` | 3.6, 3.7 |
| Clause matches multiple traps | First in Trap_Order wins (deterministic) | 4.2 |
| Trap with no dollar amount | Falls back to the type's positive `defaultExposure` | 5.2, 5.3 |
| Dollar amount over `MAX_SAFE_INTEGER` | Clamp to `Number.MAX_SAFE_INTEGER` | 5.5 |
| `resurrect` with unknown / non-trap / already-resurrected id | No-op; returns a deep-equal new list | 6.4, 6.5 |
| `globalThis.crypto.subtle` unavailable (insecure browser context) | `auditHash` rejects with "Web Crypto is unavailable" Error; `CertificateDisplay` shows the secure-context message | 9.6, 27.6 |
| Overlapping hash computations | Request-id guard; only latest state's hash shown | 27.4 |
| Whitespace-only custom paste | Drawer shows `PASTE CONTRACT TEXT TO EXHUME`; state unchanged | 20.7 |
| Empty clause list | Export button disabled | 18.4 |
| HTML/script in pasted contract | Rendered as React text; never executed | 20.8 |
| `prefers-reduced-motion` | Timer dot steady, no ECG draw, no VHS glitch, no flip, no score count-up | 16.6, 17.6, 23.6, 24.5, 25.6 |

## Testing Strategy

**Dual approach.** The fast-check property suite covers the engine's universal guarantees (500 runs each per Req 11.3–11.5); example unit tests pin the three concrete samples (Req 2) and the specific edge cases (round-half-up 2/3→67, overflow clamp, Web-Crypto-missing rejection). Each property test is tagged `Feature: clause-exhumer, Property N: <text>` and configured with `{ numRuns: 500 }`.

**Generators.** `fc.string()` and `fc.fullUnicodeString()` for the "never throws / score in range / parse determinism" properties; a composite generator that joins trap-triggering phrases (drawn from the `TRAP_DEFINITIONS` patterns) with arbitrary filler and blank-line runs, so resurrect-all runs on lists that actually contain traps (Req 11.6).

**UI verification.** UI requirements (12–29) are validated by the clean static build (Req 30.3) and visual/manual review; the math they display is already proven by the engine properties. UI is deliberately out of scope for the PBT suite per the "when not to use PBT" guidance (rendering/animation have no meaningful input-varying property).

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — a formal statement about what the system should do, bridging human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Parsing never throws

For any string input, `parseContract` returns a `ClauseList` without throwing an exception.

**Validates: Requirements 3.7, 11.5**

### Property 2: Parsing is deterministic

For any string, parsing it twice yields deep-equal `ClauseList`s; consequently every clause's trap classification depends only on its text, independent of time, randomness, and locale.

**Validates: Requirements 3.8, 4.9, 7.6**

### Property 3: Line-ending normalization is invariant

For any string, parsing the string and parsing the same string with every `\n` replaced by `\r\n` (and, separately, by `\r`) yield deep-equal `ClauseList`s.

**Validates: Requirements 3.1**

### Property 4: Clause segments are clean and ordered

For any string, every produced clause has non-empty `text` equal to its own trimmed value, contains no blank-line boundary, appears in source order, has `id === "clause-" + (index + 1)`, and has `isResurrected === false`.

**Validates: Requirements 3.2, 3.3, 3.4, 3.5, 3.9**

### Property 5: Field consistency keyed on trap status

For any parsed clause: if `isTrap` is true then `trapTitle`, `severity`, `plainEnglishWarning`, and `counterRedline` are all non-null (warning and redline non-empty) and `exposureDollars` is a positive integer; if `isTrap` is false then those four fields are null and `exposureDollars` is 0.

**Validates: Requirements 4.4, 4.7, 4.8, 5.4**

### Property 6: Detection is case-insensitive and order-resolved

For any trap-seeded text, parsing its all-uppercase and all-lowercase forms classifies the clause to the same `trapTitle`, and any clause matching more than one trap type is classified as the type that appears first in Trap_Order.

**Validates: Requirements 4.1, 4.2, 4.3**

### Property 7: Severity and weight match the trap type

For any detected trap clause, `severity` is CRITICAL when `trapTitle` is Unilateral IP Assignment, Uncapped Indemnification, or Perpetual Non-Compete and HIGH when it is Silent Auto-Renewal, Net-90 Payment Delay, or Unilateral Termination, and its scoring weight is 2 for CRITICAL and 1 for HIGH.

**Validates: Requirements 4.5, 4.6, 7.1**

### Property 8: Exposure equals the first dollar amount

For any trap clause whose text contains a dollar amount as its first amount, `exposureDollars` equals that amount's whole-dollar value with comma separators removed and any decimal part discarded; a trap with no dollar amount gets its type's positive default.

**Validates: Requirements 5.1, 5.2, 5.3**

### Property 9: Resurrection is pure (no input mutation)

For any `ClauseList`, calling `resurrect` or `resurrectAll` leaves the input list and every input clause object deep-equal to a snapshot taken before the call.

**Validates: Requirements 6.2**

### Property 10: Resurrect flips exactly one target field

For any `ClauseList` and the id of an unresurrected trap, `resurrect` returns a new list in which only that clause's `isResurrected` becomes true and every other clause and every other field is deep-equal to the input.

**Validates: Requirements 6.1, 6.3**

### Property 11: Resurrect is a no-op for invalid or settled targets

For any `ClauseList`, `resurrect` with an id that matches no clause, matches a non-trap clause, or matches an already-resurrected trap returns a new list deep-equal to the input.

**Validates: Requirements 6.4, 6.5**

### Property 12: Resurrect-all resurrects every trap only

For any `ClauseList`, `resurrectAll` returns a new list in which every trap has `isResurrected === true` and every non-trap has `isResurrected === false`.

**Validates: Requirements 6.6**

### Property 13: Survival score is an integer in range

For any `ClauseList` parsed from any of 500 generated strings, `survivalScore` returns an integer in the inclusive range 0 to 100.

**Validates: Requirements 7.5, 11.3**

### Property 14: Score endpoints

For any `ClauseList`: a list with zero traps scores 100; a list with at least one trap and zero resurrected traps scores 0.

**Validates: Requirements 7.2, 7.3**

### Property 15: Resurrect-all yields a perfect score

For any `ClauseList` parsed from any of 500 generated strings (including trap-seeded strings), applying `resurrectAll` then `survivalScore` yields 100.

**Validates: Requirements 7.4, 11.4**

### Property 16: Risk total and remaining-trap count

For any `ClauseList`, `dollarRiskNeutralized` equals the sum of `exposureDollars` over resurrected traps (0 when none are resurrected), and `unresurrectedTrapCount` plus the number of resurrected traps equals the total number of traps.

**Validates: Requirements 8.1, 8.2, 8.3**

### Property 17: Audit hash is well-formed and deterministic

For any contract text and `ClauseList`, `auditHash` resolves to a string of exactly 64 lowercase hexadecimal characters, and hashing deep-equal inputs twice yields the identical string.

**Validates: Requirements 9.1, 9.2, 9.3**

### Property 18: Audit hash is sensitive to resurrection state

For any `ClauseList` containing at least one trap, the hash computed before resurrecting a trap differs from the hash computed after that trap's `isResurrected` flips.

**Validates: Requirements 9.4**

### Property 19: Clean Markdown structure and substitution

For any contract title and `ClauseList`, `cleanContractMarkdown` returns a string whose first line is `"# " + title`, which splits on the blank-line separator into one block per clause in order, where each block equals the clause's `counterRedline` when it is a resurrected trap and the clause's original `text` otherwise; deep-equal inputs produce identical output.

**Validates: Requirements 10.1, 10.2, 10.3, 10.4, 10.5**
