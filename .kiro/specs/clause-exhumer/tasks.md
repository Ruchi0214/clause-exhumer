# Implementation Plan: Clause-Exhumer

## Overview

The whole MVP is built in one pass using TypeScript, matching the existing Next.js 16 / React / Tailwind project. The plan has five stages: static-export build configuration, the pure engine and sample library in `lib/`, the Vitest + fast-check suite, the Framer Motion UI wired to the engine, and a final build and test verification. Property tests are part of the core work (none are optional). All parsing, score math, and hashing stay in `lib/exhumer.ts` and `lib/samples.ts`. UI components stay in `components/`, except `app/layout.tsx` and `app/page.tsx`.

## Tasks

- [x] 1. Configure the static export build
  - [x] 1.1 Update `next.config.ts` for static export
    - Set `output: "export"` and `images: { unoptimized: true }`.
    - Remove `cacheComponents: true` and `partialPrefetching: true`. Add a code comment naming both options and stating that Next.js 16.5 does not support them with `output: "export"` (and that `partialPrefetching` requires `cacheComponents`).
    - Keep the existing turbopack `"*.css"` rule that applies the `@tailwindcss/turbopack` loader.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.6_

- [x] 2. Implement the engine and sample library
  - [x] 2.1 Implement `lib/exhumer.ts`
    - Export the `Severity`, `TrapTitle`, and `Clause` types, `ClauseList`, and the ordered `TRAP_DEFINITIONS` for the six trap types. Each definition has case-insensitive patterns, severity (CRITICAL for IP Assignment, Indemnification, Non-Compete; HIGH for the rest), a positive default exposure, a non-empty plain-English warning, and a non-empty counter-redline.
    - Implement `parseContract`. It normalizes CRLF/CR to LF, splits on blank-line boundaries, trims segments, drops empty ones, assigns ids `clause-N`, sets `isResurrected: false`, and never throws. It classifies by first match in Trap_Order and sets `exposureDollars` from the first dollar amount (commas removed, decimals dropped, clamped to `Number.MAX_SAFE_INTEGER`) or the type default. Non-traps get null fields and `exposureDollars` 0.
    - Implement pure `resurrect` and `resurrectAll`. `resurrect` is a no-op for unknown ids, non-traps, and already-resurrected traps. Neither mutates its input.
    - Implement `survivalScore` as round-half-up of `resurrectedWeight / totalWeight * 100` with weights 2 (CRITICAL) and 1 (HIGH). It returns 100 when there are no traps. Also implement `dollarRiskNeutralized` and `unresurrectedTrapCount`.
    - Implement async `auditHash(contractText, clauses)`. It uses `globalThis.crypto.subtle` SHA-256 over a canonical string (text plus each `id:isResurrected`, joined with `\u0000`) and returns 64 lowercase hex characters. It rejects with an Error stating Web Crypto is unavailable when `subtle` is missing.
    - Implement `cleanContractMarkdown(title, clauses)`: a `# title` first line, one block per clause (counter-redline for resurrected traps, original text otherwise), joined by exactly one blank line.
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 4.9, 5.1, 5.2, 5.3, 5.4, 5.5, 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 8.1, 8.2, 8.3, 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 10.1, 10.2, 10.3, 10.4, 10.5, 30.1_

  - [x] 2.2 Implement `lib/samples.ts`
    - Export the `Sample` interface and `SAMPLES` with exactly three embedded string-constant contracts. Use the exact titles "01 // PREDATORY SAAS VENDOR MSA ($48,000 LIABILITY TRAP)", "02 // FREELANCE WORK-FOR-HIRE IP GRAB CONTRACT", and "03 // AGENCY NET-90 & 5-YEAR NON-COMPETE AGREEMENT". Use the short labels "01 // SAAS MSA", "02 // IP GRAB", and "03 // NET-90".
    - Author each text so `parseContract` yields at least 6 clauses with at least 1 trap and at least 2 non-traps. Sample 1 has an indemnification clause with `$48,000`. Sample 2 has a unilateral IP assignment clause. Sample 3 has a Net-90 clause and a multi-year non-compete. Across the three samples, all six trap types must be detected (Silent Auto-Renewal and Unilateral Termination can sit in any sample).
    - Check the samples against the engine and tune the clause wording so the detections hold.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 30.1_

- [x] 3. Set up Vitest and the fast-check suite
  - [x] 3.1 Add Vitest setup and `tests/exhumer.pbt.test.ts`, then run it until it passes
    - Install `vitest` and `fast-check` as dev dependencies if they are missing. Add `vitest.config.ts` (`defineConfig` from `vitest/config`, `environment: "node"`, `include: ["tests/**/*.test.ts"]`) and add `"test": "vitest run"` to `package.json`.
    - Write property tests with `{ numRuns: 500 }`, each tagged `Feature: clause-exhumer, Property N`. Use generators for arbitrary strings plus a composite generator that joins trap-triggering phrases, filler text, and blank-line runs, so the resurrect-all property runs on lists that contain traps.
    - Required 500-run properties: **Property 13** (score is an integer in [0,100]), **Property 15** (`resurrectAll` then `survivalScore` yields 100), and **Property 1** (parsing never throws).
    - Other design properties: **Property 2** (deterministic parse), **Property 3** (CRLF/CR invariance), **Property 4** (clean ordered segments, ids, `isResurrected` false), **Property 5** (field consistency by trap status), **Property 6** (case-insensitive detection, Trap_Order resolution), **Property 7** (severity and weight by type), **Property 8** (exposure equals first dollar amount or the default), **Property 9** (resurrect purity), **Property 10** (resurrect flips exactly one field), **Property 11** (no-op for invalid or settled targets), **Property 12** (resurrect-all touches traps only), **Property 14** (score endpoints), **Property 16** (risk total and remaining-trap count), **Property 17** (hash is 64 lowercase hex and deterministic), **Property 18** (hash changes when resurrection state changes), **Property 19** (clean Markdown structure and substitution).
    - Add example tests that pin the three samples (titles, labels, at least 6 clauses, 48000 exposure, IP trap, Net-90 and non-compete traps, all six trap types covered), the 2/3 → 67 rounding example, the overflow clamp, and the hash rejection when `crypto.subtle` is unavailable.
    - Run `npx vitest run` and fix the engine or tests until it exits with code 0.
    - _Requirements: 2.4, 2.5, 2.6, 2.7, 2.8, 3.1, 3.2, 3.3, 3.4, 3.5, 3.7, 3.8, 3.9, 4.1, 4.2, 4.3, 4.5, 4.6, 4.7, 4.8, 4.9, 5.1, 5.2, 5.3, 5.4, 5.5, 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 8.1, 8.2, 8.3, 9.1, 9.2, 9.3, 9.4, 9.6, 10.1, 10.2, 10.3, 10.4, 10.5, 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7_

- [x] 4. Build the user interface
  - [x] 4.1 Implement the layout, global styles, and CRT overlay
    - Install `framer-motion` if it is missing. In `app/layout.tsx` (Server Component), load Orbitron, Work Sans, and Kode Mono via `next/font/google` as CSS variables. Set Work Sans as the body font and `metadata.title` to "CLAUSE-EXHUMER". Render `<CRTOverlay />`.
    - Rewrite `app/globals.css`. Keep the Tailwind import and define theme tokens for Archival Black `#08090C`, Bone White `#F3F2EE`, Blood Crimson `#FF2E2E`, and Electric Mint `#00E676`, plus the three font variables. Force the black background and Bone White text, and remove the `prefers-color-scheme` light/dark tokens. Add visible focus-outline styles and the CSS for the REC dot blink and the CRT scanline and grain.
    - Create `components/CRTOverlay.tsx`: a fixed, full-viewport, `pointer-events-none`, `aria-hidden="true"` layer with opacity of at most 0.15. It uses CSS gradients or an inline SVG for scanlines and grain, with no external image requests.
    - Follow the design system: 2px solid borders, square corners, the `shadow-[4px_4px_0px_0px_rgba(255,255,255,0.12)]` offset mat, and gradients only in the CRT overlay.
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 13.1, 13.2, 13.3, 13.4, 13.5, 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7, 29.2, 30.2_

  - [x] 4.2 Implement the Header and its child components
    - Create `components/Header.tsx` (`'use client'`) with props `clauses`, `title`, and `contractText`. It contains the Ghost headline as the page's only `h1` (Orbitron "CLAUSE-EXHUMER", Bone White front layer, duplicate back layer offset 2–6px at opacity ≤ 0.35 with `aria-hidden="true"`), the OSD timer, the ECG line, and the export button.
    - Create `components/OSDTimer.tsx`. It prerenders `REC ● 00:00:00` and counts whole seconds from mount in zero-padded HH:MM:SS. "REC ●" is Blood Crimson in Kode Mono. The dot blinks on a 1s cycle (500ms on/off) and stays steady under reduced motion while the time keeps updating.
    - Create `components/ECGLine.tsx`: a Framer Motion `motion.path` looping `pathLength` 0→1. It draws a jagged Blood Crimson path labeled "VITALS CRITICAL" while `unresurrectedTrapCount > 0`, and a steady Electric Mint path labeled "VITALS STABLE" at zero. It switches within 1s and renders fully drawn without animation under reduced motion.
    - Create `components/ExportButton.tsx`. The Frame button "EXPORT CLEAN CONTRACT (.MD)" builds a `text/markdown` Blob from `cleanContractMarkdown(title, clauses)` and downloads `clause-exhumer-clean-contract.md` through an object URL, with no network request. It is disabled when `clauses` is empty.
    - _Requirements: 14.4, 14.6, 15.1, 15.2, 15.3, 16.1, 16.2, 16.3, 16.4, 16.5, 16.6, 17.1, 17.2, 17.3, 17.4, 17.5, 17.6, 18.1, 18.2, 18.3, 18.4, 29.1, 30.1, 30.2_

  - [x] 4.3 Implement the Archive Bar, Clause Stream, Clause Card, and Vital Signs components
    - Create `components/ArchiveBar.tsx` with three sample buttons ("01 // SAAS MSA", "02 // IP GRAB", "03 // NET-90") carrying `aria-pressed` (all false for a custom contract), and a "PASTE CUSTOM CONTRACT" toggle with `aria-expanded`. Include the Paste Drawer: a labeled textarea (`maxLength={100000}`) and an "EXHUME CONTRACT" button. Whitespace-only input shows "PASTE CONTRACT TEXT TO EXHUME" and changes nothing. Valid input calls back to the page and closes the drawer. Render all text as React children (no `dangerouslySetInnerHTML`).
    - Create `components/ClauseStream.tsx`. It renders one `ClauseCard` per clause in order and shows "NO BURIED TRAPS DETECTED" above the first card when the list has zero traps.
    - Create `components/ClauseCard.tsx`. It is a Frame with a zero-padded 1-based number in Kode Mono. A non-trap card has a reduced-opacity Bone White border and no animation. An unresurrected trap has a Blood Crimson border and shows trap title, severity, original text, plain-English warning, an exposure badge (`Intl.NumberFormat` USD, no decimals), a looping Framer Motion glitch of at most 3px horizontally, and a "RESURRECT CLAUSE" button. A resurrected card has an Electric Mint border, shows the counter-redline, shows a "RESURRECTED" label in place of the button, and plays a `rotateY` flip of at most 700ms. Reduced motion removes the glitch and the flip.
    - Create `components/VitalSignsStage.tsx`. It is a Frame headed "VITAL SIGNS" containing `ScoreDisplay`, the "DOLLAR RISK NEUTRALIZED" USD figure in Kode Mono, `CertificateDisplay`, a "fast-check PBT VERIFIED" Frame badge, and a "RESURRECT ALL TRAPS" button that is disabled when `unresurrectedTrapCount` is 0.
    - Create `components/ScoreDisplay.tsx`. It shows `survivalScore` as an integer in Kode Mono and counts to the new value within 1000ms using Framer Motion `animate()`, landing on the exact value. It is Blood Crimson while unresurrected traps remain and Electric Mint at zero, and it jumps immediately under reduced motion.
    - Create `components/CertificateDisplay.tsx`. It shows "SHA-256 CERTIFICATE" and calls `auditHash` in an effect keyed on the contract text and the `isResurrected` signature. It shows "COMPUTING…" while pending. A request-id guard ensures only the latest result is shown. The hash wraps with `break-all` inside the Frame at 320px and wider. On rejection it shows "HASH UNAVAILABLE: WEB CRYPTO REQUIRES A SECURE CONTEXT".
    - Use `'use client'` and native `button` and `textarea` controls throughout. Components compute nothing themselves and call the `lib/exhumer.ts` functions.
    - _Requirements: 14.1, 14.4, 14.5, 14.6, 14.7, 19.1, 19.5, 20.1, 20.2, 20.3, 20.4, 20.5, 20.6, 20.7, 20.8, 21.1, 21.2, 21.3, 22.1, 22.2, 22.3, 22.4, 23.1, 23.2, 23.3, 23.4, 23.5, 23.6, 24.1, 24.2, 24.3, 24.4, 24.5, 25.1, 25.2, 25.3, 25.4, 25.5, 25.6, 26.1, 26.2, 27.1, 27.2, 27.3, 27.4, 27.5, 27.6, 28.1, 28.2, 28.3, 28.4, 29.1, 29.2, 30.1, 30.2_

  - [x] 4.4 Implement `app/page.tsx` and wire the app together
    - Make it a Client Component that owns `title`, `contractText`, and `clauses` state. Initialize them from `SAMPLES[0]` with `parseContract`.
    - Compose `Header`, `ArchiveBar`, the current-title heading above the stream, `ClauseStream`, and `VitalSignsStage`. On desktop (≥1024px) use a 65% / 35% grid, with the vital-signs column sticky at `top-6`. Below 1024px, stack the vital-signs stage above the stream.
    - `loadSample(i)` sets the title and text and parses fresh (all unresurrected). `exhumeCustom(text)` sets the title to "CUSTOM CONTRACT" and parses. `onResurrect(id)` and `onResurrectAll()` replace the state with the `resurrect` and `resurrectAll` results.
    - Make sure every component import resolves and no logic or domain type is duplicated in the UI.
    - _Requirements: 15.1, 19.2, 19.3, 19.4, 19.5, 20.4, 20.5, 20.6, 21.1, 21.2, 21.3, 24.1, 28.3, 30.1, 30.2_

- [ ] 5. Final verification
  - [ ] 5.1 Run the static build and the test suite
    - Run `npm run build` and confirm it finishes with zero errors and writes `out/index.html` containing the prerendered "CLAUSE-EXHUMER" headline. Fix any type, lint, or export errors in the code (not the specs).
    - Run `npx vitest run` and confirm it still passes (exit code 0).
    - Ensure all tests pass, ask the user if questions arise.
    - _Requirements: 1.5, 1.6, 11.7, 16.2, 30.3, 30.4_

## Notes

- All tasks are required for the single-pass MVP, and none are marked optional.
- Property tests are grouped into one test file (task 3.1) to keep the plan coarse. Each property keeps its design number and the requirements it validates.
- Requirement 7.1 keeps the round-half-up formula. UI danger colors and the "RESURRECT ALL TRAPS" state are driven by the unresurrected-trap count, not by the rounded score.
- `npm run build` needs network access to Google Fonts at build time, because `next/font` self-hosts the fonts.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "2.1"] },
    { "id": 1, "tasks": ["2.2", "4.1"] },
    { "id": 2, "tasks": ["3.1", "4.2", "4.3"] },
    { "id": 3, "tasks": ["4.4"] },
    { "id": 4, "tasks": ["5.1"] }
  ]
}
```
