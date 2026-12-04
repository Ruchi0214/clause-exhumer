# Requirements Document

## Introduction

Clause-Exhumer is a static, client-only web tool that "exhumes" predatory clauses buried in contracts. A user loads one of three sample contracts or pastes a custom contract. A deterministic engine splits the text into numbered clauses, flags six trap types, estimates the dollar exposure of each trap, and computes a severity-weighted Survival Score. The user "resurrects" trap clauses by swapping in safe counter-redlines, watches the Survival Score, the neutralized dollar risk, and a live SHA-256 audit certificate update, and exports the patched contract as a Markdown file.

The feature has two parts:

- **Part A, core engine:** static export build configuration (next.config.ts), the sample contract library (lib/samples.ts), the deterministic engine (lib/exhumer.ts), and a fast-check property-based test suite run by Vitest (tests/exhumer.pbt.test.ts).
- **Part B, user interface:** the root layout and global styles (app/layout.tsx, app/globals.css), the Header component (components/Header.tsx), and the main page (app/page.tsx) with the Archive Bar, the Clause Stream, and the Vital Signs Stage, styled with the 2027 Squarespace Circle design system (framed, distorted lens, scrollytelling).

Project steering constraints apply to both parts: static export only, with no backend, no API keys, and no login screens. All contract parsing, Survival Score math, and SHA-256 hashing live in lib/exhumer.ts and lib/samples.ts. UI components live in components/.

Scope note: the clarify phase originally scoped this spec to the core engine only. The user then requested the complete UI, so this document covers Part A and Part B. Nothing has been implemented yet; lib/, tests/, and components/ do not exist.

## Glossary

### Systems and components

- **Build_Config**: The Next.js configuration file next.config.ts at the workspace root.
- **Static_Build**: The output of `npm run build`: a static site written to the out/ folder.
- **Sample_Library**: The module lib/samples.ts, which exports the three sample contracts.
- **Exhumer_Engine**: The module lib/exhumer.ts, which parses Contract_Text into a Clause_List, detects traps, performs Resurrection, and computes the Survival_Score, Dollar_Risk_Neutralized, Audit_Hash, and Clean_Contract_Markdown.
- **PBT_Suite**: The fast-check property-based test file tests/exhumer.pbt.test.ts.
- **Vitest_Setup**: The Vitest configuration file at the workspace root together with the `test` script in package.json.
- **Root_Layout**: The root layout app/layout.tsx together with the global stylesheet app/globals.css.
- **CRT_Overlay**: A decorative full-viewport layer rendered by the Root_Layout that draws CRT scanlines and film grain over the page.
- **Header**: The component components/Header.tsx, which contains the Ghost_Headline, the OSD_Timer, the ECG_Line, and the Export_Button.
- **Ghost_Headline**: The double-layer "CLAUSE-EXHUMER" headline inside the Header.
- **OSD_Timer**: The camcorder-style "REC ●" on-screen-display elapsed-time counter inside the Header.
- **ECG_Line**: The animated SVG heartbeat line inside the Header.
- **Export_Button**: The "EXPORT CLEAN CONTRACT (.MD)" button inside the Header.
- **Exhumer_Page**: The page app/page.tsx. The Exhumer_Page owns the current contract title, the current Contract_Text, and the current Clause_List, and composes the Header, the Archive_Bar, the Clause_Stream, and the Vital_Signs_Stage.
- **Archive_Bar**: The top bar of the Exhumer_Page that contains the three sample buttons and the "PASTE CUSTOM CONTRACT" toggle.
- **Paste_Drawer**: The collapsible panel, opened from the Archive_Bar, where the user pastes a custom contract.
- **Clause_Stream**: The left column of the Exhumer_Page that renders one Clause_Card per Clause.
- **Clause_Card**: The framed card that renders a single Clause.
- **Vital_Signs_Stage**: The right-column dossier of the Exhumer_Page that contains the Score_Display, the Dollar_Risk_Neutralized figure, the Certificate_Display, the PBT badge, and the "RESURRECT ALL TRAPS" button.
- **Score_Display**: The animated Survival_Score figure inside the Vital_Signs_Stage.
- **Certificate_Display**: The live SHA-256 Audit_Hash panel inside the Vital_Signs_Stage.
- **Exhumer_UI**: The Root_Layout, the Exhumer_Page, and every component under components/, taken together.

### Domain terms

- **Contract_Text**: The raw text of a contract, supplied by the Sample_Library or pasted by the user.
- **Clause**: An object produced by the Exhumer_Engine with the fields `id` (string), `text` (string), `isTrap` (boolean), `trapTitle` (string or null), `severity` ("CRITICAL", "HIGH", or null), `plainEnglishWarning` (string or null), `exposureDollars` (number), `counterRedline` (string or null), and `isResurrected` (boolean).
- **Clause_List**: The ordered array of Clauses that the Exhumer_Engine produces from one Contract_Text.
- **Clause_Boundary**: A run of one or more consecutive lines that contain only whitespace characters, evaluated after line endings are normalized to LF.
- **Trap_Type**: One of six predatory clause categories, listed here in Trap_Order:
  1. **Unilateral IP Assignment**: a clause that assigns all intellectual property or work product to the other party, including pre-existing IP or work created outside the engagement.
  2. **Uncapped Indemnification**: a clause that requires the signer to indemnify, defend, or hold harmless the other party without a cap on the signer's liability.
  3. **Silent Auto-Renewal**: a clause that renews the term automatically without notice to the signer, or that requires a long advance notice window to cancel.
  4. **Net-90 Payment Delay**: a clause that makes payment due 90 or more days after invoice.
  5. **Perpetual Non-Compete**: a clause that restricts the signer from competing, working for competitors, or soliciting clients for a perpetual or multi-year period.
  6. **Unilateral Termination**: a clause that lets only the other party terminate at will, without cause, or without notice.
- **Trap_Order**: The fixed order of the six Trap_Types shown in the Trap_Type definition, used to resolve Clauses that match more than one Trap_Type.
- **Detection_Pattern**: The set of case-insensitive phrase patterns that the Exhumer_Engine defines for one Trap_Type.
- **Trap_Clause**: A Clause whose `isTrap` field is true.
- **Severity**: The risk level of a Trap_Clause: "CRITICAL" or "HIGH".
- **Severity_Weight**: The scoring weight of a Severity: 2 for CRITICAL and 1 for HIGH.
- **Resurrection**: The operation that sets `isResurrected` to true on a Trap_Clause, which marks the Trap_Clause as replaced by its Counter_Redline.
- **Unresurrected_Trap**: A Trap_Clause whose `isResurrected` field is false.
- **Survival_Score**: The severity-weighted integer from 0 to 100 that measures how much of a Clause_List's trap weight has been resurrected.
- **Dollar_Amount**: A substring of Clause text consisting of a "$" character immediately followed by one or more digits, optionally grouped with comma thousands separators, and optionally followed by a decimal point and digits (for example "$48,000" or "$1,250.75").
- **Exposure_Dollars**: The non-negative whole-dollar risk estimate stored in a Clause's `exposureDollars` field.
- **Default_Exposure**: The fixed positive-integer Exposure_Dollars value that the Exhumer_Engine defines for each Trap_Type, used when a Trap_Clause contains no Dollar_Amount.
- **Dollar_Risk_Neutralized**: The sum of Exposure_Dollars over all resurrected Trap_Clauses in a Clause_List.
- **Plain_English_Warning**: The fixed plain-language explanation of a Trap_Type, stored in a Trap_Clause's `plainEnglishWarning` field.
- **Counter_Redline**: The fixed safe replacement clause text for a Trap_Type, stored in a Trap_Clause's `counterRedline` field.
- **Audit_Hash**: The SHA-256 digest, as 64 lowercase hexadecimal characters, of a canonical serialization of a Contract_Text and the `id` and `isResurrected` values of its Clause_List.
- **Clean_Contract_Markdown**: The Markdown document that the Exhumer_Engine produces from a contract title and a Clause_List, in which each resurrected Trap_Clause is replaced by its Counter_Redline.
- **Frame**: The design-system container style: a 2px solid border, square corners, and the Offset_Mat.
- **Offset_Mat**: The solid offset shadow `4px 4px 0px 0px rgba(255,255,255,0.12)` (Tailwind class `shadow-[4px_4px_0px_0px_rgba(255,255,255,0.12)]`).
- **Archival_Black**: The background color #08090C.
- **Bone_White**: The default text color #F3F2EE.
- **Blood_Crimson**: The color #FF2E2E, used to mark Unresurrected_Traps.
- **Electric_Mint**: The color #00E676, used to mark resurrected Clauses and stable vital signs.
- **Display_Font**: The Orbitron typeface, used for display headlines.
- **Editorial_Font**: The Work Sans typeface, used for editorial copy.
- **OSD_Font**: The Kode Mono typeface, used for on-screen-display timestamps and counters.
- **Desktop_Viewport**: A browser viewport at least 1024 CSS pixels wide.
- **Reduced_Motion_Preference**: The user's operating system setting that makes the CSS media query `prefers-reduced-motion: reduce` match.

## Requirements

### Requirement 1: Static Export Build Configuration

**User Story:** As the site owner, I want the project to build as a fully static site, so that I can host Clause-Exhumer on an always-on static host with zero backend.

#### Acceptance Criteria

1. THE Build_Config SHALL set the `output` option to "export".
2. THE Build_Config SHALL set the `images` option to `{ unoptimized: true }`.
3. THE Build_Config SHALL retain the existing `cacheComponents: true` option, the existing `partialPrefetching: true` option, and the existing turbopack "*.css" rule that applies the @tailwindcss/turbopack loader.
4. IF a retained option from criterion 3 causes `npm run build` to fail when `output` is "export", THEN THE Build_Config SHALL omit that option and include a code comment that names the omitted option and states the incompatibility.
5. WHEN `npm run build` runs, THE Static_Build SHALL complete with exit code 0 and write an out/ folder that contains index.html.
6. THE Static_Build SHALL consist only of static files (HTML, CSS, JavaScript, fonts, and images) that run without a server-side runtime, API keys, or a login screen.

### Requirement 2: Sample Contract Library

**User Story:** As a user, I want three realistic one-click sample contracts, so that I can see trap detection without supplying a contract of my own.

#### Acceptance Criteria

1. THE Sample_Library SHALL export exactly three sample contracts, each with a unique id, a title, a short label, and a Contract_Text.
2. THE Sample_Library SHALL assign the titles "01 // PREDATORY SAAS VENDOR MSA ($48,000 LIABILITY TRAP)", "02 // FREELANCE WORK-FOR-HIRE IP GRAB CONTRACT", and "03 // AGENCY NET-90 & 5-YEAR NON-COMPETE AGREEMENT" to the first, second, and third samples respectively.
3. THE Sample_Library SHALL assign the short labels "01 // SAAS MSA", "02 // IP GRAB", and "03 // NET-90" to the first, second, and third samples respectively.
4. THE Sample_Library SHALL provide, for each sample, a Contract_Text that the Exhumer_Engine splits into at least 6 Clauses, of which at least 1 is a Trap_Clause and at least 2 are not Trap_Clauses.
5. THE Sample_Library SHALL provide a Contract_Text for the first sample that the Exhumer_Engine parses into at least one Uncapped Indemnification Trap_Clause with an Exposure_Dollars value of 48000.
6. THE Sample_Library SHALL provide a Contract_Text for the second sample that the Exhumer_Engine parses into at least one Unilateral IP Assignment Trap_Clause.
7. THE Sample_Library SHALL provide a Contract_Text for the third sample that the Exhumer_Engine parses into at least one Net-90 Payment Delay Trap_Clause and at least one Perpetual Non-Compete Trap_Clause.
8. THE Sample_Library SHALL provide Contract_Texts such that each of the six Trap_Types is detected in at least one of the three samples.
9. THE Sample_Library SHALL embed each sample Contract_Text as a string constant in source code, so that loading a sample requires no network or file-system access.

### Requirement 3: Clause Parsing

**User Story:** As a user, I want contract text split into numbered clauses, so that I can review each clause on its own.

#### Acceptance Criteria

1. WHEN the Exhumer_Engine receives a Contract_Text, THE Exhumer_Engine SHALL convert CRLF and CR line endings to LF before splitting.
2. WHEN the Exhumer_Engine receives a Contract_Text, THE Exhumer_Engine SHALL split the Contract_Text into segments at each Clause_Boundary.
3. THE Exhumer_Engine SHALL trim leading and trailing whitespace from each segment and discard each segment that is empty after trimming.
4. THE Exhumer_Engine SHALL produce one Clause per remaining segment, in the order the segments appear in the Contract_Text, with the trimmed segment as the Clause `text`.
5. THE Exhumer_Engine SHALL assign each Clause the `id` "clause-N", where N is the Clause's 1-based position in the Clause_List.
6. WHEN the Exhumer_Engine receives a Contract_Text that is empty or contains only whitespace, THE Exhumer_Engine SHALL return an empty Clause_List.
7. WHEN the Exhumer_Engine receives any string as a Contract_Text, THE Exhumer_Engine SHALL return a Clause_List without throwing an exception.
8. WHEN the Exhumer_Engine parses the same Contract_Text more than once, THE Exhumer_Engine SHALL return deep-equal Clause_Lists.
9. THE Exhumer_Engine SHALL set `isResurrected` to false on every Clause of a newly parsed Clause_List.

### Requirement 4: Trap Detection and Classification

**User Story:** As a user, I want each predatory clause flagged with a trap type, a severity, a plain-English warning, and a safe counter-redline, so that I understand the risk and know what to ask for instead.

#### Acceptance Criteria

1. WHEN a Clause `text` matches the Detection_Pattern of at least one Trap_Type, THE Exhumer_Engine SHALL set `isTrap` to true on that Clause.
2. WHEN a Clause `text` matches the Detection_Patterns of more than one Trap_Type, THE Exhumer_Engine SHALL classify the Clause as the matching Trap_Type that appears first in Trap_Order.
3. THE Exhumer_Engine SHALL evaluate every Detection_Pattern case-insensitively.
4. WHEN the Exhumer_Engine classifies a Trap_Clause, THE Exhumer_Engine SHALL set `trapTitle` to the name of the classified Trap_Type.
5. WHEN the Exhumer_Engine classifies a Trap_Clause as Unilateral IP Assignment, Uncapped Indemnification, or Perpetual Non-Compete, THE Exhumer_Engine SHALL set `severity` to "CRITICAL".
6. WHEN the Exhumer_Engine classifies a Trap_Clause as Silent Auto-Renewal, Net-90 Payment Delay, or Unilateral Termination, THE Exhumer_Engine SHALL set `severity` to "HIGH".
7. WHEN the Exhumer_Engine classifies a Trap_Clause, THE Exhumer_Engine SHALL set `plainEnglishWarning` to the non-empty Plain_English_Warning and `counterRedline` to the non-empty Counter_Redline defined for the classified Trap_Type.
8. WHEN a Clause `text` matches no Detection_Pattern, THE Exhumer_Engine SHALL set `isTrap` to false and set `trapTitle`, `severity`, `plainEnglishWarning`, and `counterRedline` to null.
9. THE Exhumer_Engine SHALL derive each Clause's trap classification from that Clause's `text` alone, independent of the current time, random values, locale settings, and other Clauses.

### Requirement 5: Exposure Dollars

**User Story:** As a user, I want each trap tagged with a dollar exposure figure, so that I can see what a buried clause could cost me.

#### Acceptance Criteria

1. WHEN a Trap_Clause `text` contains at least one Dollar_Amount, THE Exhumer_Engine SHALL set `exposureDollars` to the whole-dollar value of the first Dollar_Amount, with comma separators removed and any decimal part discarded (for example "$48,000" yields 48000 and "$1,250.75" yields 1250).
2. WHEN a Trap_Clause `text` contains no Dollar_Amount, THE Exhumer_Engine SHALL set `exposureDollars` to the Default_Exposure of the classified Trap_Type.
3. THE Exhumer_Engine SHALL define a Default_Exposure that is a positive integer for each of the six Trap_Types.
4. WHEN a Clause is not a Trap_Clause, THE Exhumer_Engine SHALL set `exposureDollars` to 0.
5. IF the whole-dollar value of the first Dollar_Amount exceeds Number.MAX_SAFE_INTEGER, THEN THE Exhumer_Engine SHALL set `exposureDollars` to Number.MAX_SAFE_INTEGER.

### Requirement 6: Clause Resurrection

**User Story:** As a user, I want to resurrect one trap clause or all trap clauses at once, so that I can patch the contract with safe counter-redlines.

#### Acceptance Criteria

1. WHEN the Exhumer_Engine receives a resurrect request with a Clause_List and the `id` of a Trap_Clause, THE Exhumer_Engine SHALL return a new Clause_List in which that Trap_Clause has `isResurrected` set to true.
2. WHEN the Exhumer_Engine processes a resurrect request or a resurrect-all request, THE Exhumer_Engine SHALL leave the input Clause_List and its Clause objects unmodified.
3. WHEN the Exhumer_Engine processes a resurrect request, THE Exhumer_Engine SHALL return every non-targeted Clause, and every field other than `isResurrected` of the targeted Clause, with values equal to the input values.
4. WHEN a resurrect request specifies an `id` that matches no Clause or matches a Clause that is not a Trap_Clause, THE Exhumer_Engine SHALL return a new Clause_List that is deep-equal to the input Clause_List.
5. WHEN a resurrect request targets a Trap_Clause whose `isResurrected` is already true, THE Exhumer_Engine SHALL return a new Clause_List that is deep-equal to the input Clause_List.
6. WHEN the Exhumer_Engine receives a resurrect-all request with a Clause_List, THE Exhumer_Engine SHALL return a new Clause_List in which every Trap_Clause has `isResurrected` set to true and every Clause that is not a Trap_Clause keeps `isResurrected` false.

### Requirement 7: Survival Score

**User Story:** As a user, I want a single severity-weighted 0–100 Survival Score, so that I can see at a glance how much risk remains in the contract.

#### Acceptance Criteria

1. THE Exhumer_Engine SHALL compute the Survival_Score of a Clause_List as round(resurrectedWeight ÷ totalWeight × 100), where totalWeight is the sum of the Severity_Weights of all Trap_Clauses, resurrectedWeight is the sum of the Severity_Weights of the resurrected Trap_Clauses, and round rounds a fractional value of exactly .5 up to the next integer (for example, one CRITICAL and one HIGH Trap_Clause with only the CRITICAL one resurrected yields round(2 ÷ 3 × 100) = 67).
2. WHEN a Clause_List contains zero Trap_Clauses, THE Exhumer_Engine SHALL return a Survival_Score of 100.
3. WHEN a Clause_List contains at least one Trap_Clause and zero resurrected Trap_Clauses, THE Exhumer_Engine SHALL return a Survival_Score of 0.
4. WHEN every Trap_Clause in a Clause_List is resurrected, THE Exhumer_Engine SHALL return a Survival_Score of 100.
5. THE Exhumer_Engine SHALL return every Survival_Score as an integer in the range 0 to 100 inclusive.
6. WHEN the Exhumer_Engine computes the Survival_Score of deep-equal Clause_Lists more than once, THE Exhumer_Engine SHALL return the same value.

### Requirement 8: Risk Totals

**User Story:** As a user, I want the engine to total the dollar risk I have neutralized and count the traps that remain, so that the UI can show progress without doing its own math.

#### Acceptance Criteria

1. THE Exhumer_Engine SHALL compute the Dollar_Risk_Neutralized of a Clause_List as the sum of `exposureDollars` over all resurrected Trap_Clauses.
2. WHEN a Clause_List contains zero resurrected Trap_Clauses, THE Exhumer_Engine SHALL return a Dollar_Risk_Neutralized of 0.
3. THE Exhumer_Engine SHALL compute the number of Unresurrected_Traps in a Clause_List.

### Requirement 9: Audit Hash

**User Story:** As a user, I want a SHA-256 certificate that changes whenever the contract or its resurrection state changes, so that I have a tamper-evident fingerprint of the patched contract.

#### Acceptance Criteria

1. WHEN the Exhumer_Engine receives a Contract_Text and its Clause_List for hashing, THE Exhumer_Engine SHALL compute the Audit_Hash asynchronously by applying SHA-256 through `crypto.subtle.digest` to the UTF-8 encoding of a canonical serialization of the Contract_Text followed by each Clause `id` and `isResurrected` value in Clause_List order.
2. THE Exhumer_Engine SHALL return each Audit_Hash as a string of exactly 64 lowercase hexadecimal characters.
3. WHEN the Exhumer_Engine hashes the same Contract_Text with deep-equal Clause_Lists more than once, THE Exhumer_Engine SHALL return the same Audit_Hash.
4. WHEN the `isResurrected` value of any Clause in a Clause_List changes, THE Exhumer_Engine SHALL produce an Audit_Hash that differs from the Audit_Hash of the previous state.
5. THE Exhumer_Engine SHALL obtain `crypto.subtle` from `globalThis`, so that hashing runs in browsers and in Node.js 20 or later without polyfills.
6. IF `globalThis.crypto.subtle` is unavailable, THEN THE Exhumer_Engine SHALL reject the hashing promise with an Error whose message states that Web Crypto is unavailable.

### Requirement 10: Clean Contract Markdown

**User Story:** As a user, I want a clean Markdown version of the patched contract, so that I can send the safe version to the other party.

#### Acceptance Criteria

1. WHEN the Exhumer_Engine receives a contract title and a Clause_List for export, THE Exhumer_Engine SHALL return a Clean_Contract_Markdown whose first line is a level-1 Markdown heading containing the contract title.
2. THE Exhumer_Engine SHALL include every Clause of the Clause_List in the Clean_Contract_Markdown, in Clause_List order, with exactly one blank line between consecutive Clauses.
3. THE Exhumer_Engine SHALL write the `counterRedline` of each resurrected Trap_Clause into the Clean_Contract_Markdown in place of that Clause's `text`.
4. THE Exhumer_Engine SHALL write the original `text` of each Unresurrected_Trap and of each Clause that is not a Trap_Clause into the Clean_Contract_Markdown.
5. WHEN the Exhumer_Engine receives the same contract title and deep-equal Clause_Lists more than once, THE Exhumer_Engine SHALL return identical Clean_Contract_Markdown strings.

### Requirement 11: Property-Based Test Suite and Vitest Setup

**User Story:** As a developer, I want property-based tests that run with a single command, so that I can trust the engine's score and parsing guarantees on arbitrary input.

#### Acceptance Criteria

1. THE Vitest_Setup SHALL provide a Vitest configuration file that runs the test files under tests/ in the Node.js environment.
2. THE Vitest_Setup SHALL define a `test` script in package.json that runs Vitest in single-run mode (`vitest run`).
3. THE PBT_Suite SHALL verify with fast-check, over 500 generated strings, that the Survival_Score of the Clause_List parsed from each string is an integer in the range 0 to 100 inclusive.
4. THE PBT_Suite SHALL verify with fast-check, over 500 generated strings, that applying resurrect-all to the Clause_List parsed from each string yields a Survival_Score of 100.
5. THE PBT_Suite SHALL verify with fast-check, over 500 generated strings, that parsing each string completes without throwing an exception.
6. THE PBT_Suite SHALL generate inputs that include arbitrary strings and strings that combine trap-triggering phrases with arbitrary text and blank lines, so that the resurrect-all property runs on Clause_Lists that contain Trap_Clauses.
7. WHEN `npx vitest run` is executed, THE PBT_Suite SHALL pass with exit code 0.

### Requirement 12: Root Layout, Fonts, and Base Colors

**User Story:** As a user, I want the archival black theme and the three design-system typefaces applied site-wide, so that the tool looks like a forensic evidence screen.

#### Acceptance Criteria

1. THE Root_Layout SHALL load Orbitron, Work Sans, and Kode Mono through `next/font/google` and expose each typeface as a CSS variable.
2. THE Root_Layout SHALL apply the Editorial_Font as the default body font.
3. THE Root_Layout SHALL set the page background to Archival_Black and the default text color to Bone_White, regardless of the operating system color-scheme preference.
4. THE Root_Layout SHALL set the document title metadata to "CLAUSE-EXHUMER".

### Requirement 13: CRT Film-Grain Scanline Overlay

**User Story:** As a user, I want a subtle CRT film-grain and scanline texture over the page, so that the interface reads as archival footage without blocking interaction.

#### Acceptance Criteria

1. THE Root_Layout SHALL render the CRT_Overlay as a fixed-position layer that covers the full viewport and stacks above the page content.
2. THE CRT_Overlay SHALL set `pointer-events` to none, so that clicks, keyboard focus, and text selection reach the content beneath the CRT_Overlay.
3. THE CRT_Overlay SHALL draw horizontal scanlines and a film-grain texture using CSS gradients or inline SVG data, with no external image requests.
4. THE CRT_Overlay SHALL render at an opacity of at most 0.15.
5. THE CRT_Overlay SHALL carry `aria-hidden="true"`.

### Requirement 14: Design System Rules

**User Story:** As the site owner, I want every surface to follow the 2027 Squarespace Circle design system, so that the tool avoids the look of a generic AI SaaS product.

#### Acceptance Criteria

1. THE Exhumer_UI SHALL render every Frame with a 2px solid border, square corners, and the Offset_Mat.
2. THE Exhumer_UI SHALL draw every color from Archival_Black, Bone_White, Blood_Crimson, Electric_Mint, and white or Bone_White at reduced opacity.
3. THE Exhumer_UI SHALL limit gradient usage to the scanline and film-grain texture of the CRT_Overlay.
4. THE Exhumer_UI SHALL use the Display_Font for the Ghost_Headline and section headings.
5. THE Exhumer_UI SHALL use the Editorial_Font for Clause text, Plain_English_Warnings, Counter_Redlines, and body copy.
6. THE Exhumer_UI SHALL use the OSD_Font for the OSD_Timer, Clause numbers, the Survival_Score, dollar figures, and the Audit_Hash.
7. THE Exhumer_UI SHALL use Blood_Crimson to mark Unresurrected_Traps and Electric_Mint to mark resurrected Clauses.

### Requirement 15: Ghosted Headline

**User Story:** As a user, I want a ghosted double-layer CLAUSE-EXHUMER headline, so that the brand reads like a distorted lens capture.

#### Acceptance Criteria

1. THE Header SHALL render the Ghost_Headline text "CLAUSE-EXHUMER" in the Display_Font as the only h1 element on the Exhumer_Page.
2. THE Ghost_Headline SHALL render a front text layer in Bone_White and a duplicate back text layer offset from the front layer by 2 to 6 pixels at an opacity of at most 0.35.
3. THE Ghost_Headline SHALL mark the duplicate back text layer with `aria-hidden="true"`, so that assistive technologies announce the headline once.

### Requirement 16: REC On-Screen-Display Timer

**User Story:** As a user, I want a live blinking REC timer, so that the session feels like a recorded evidence review.

#### Acceptance Criteria

1. THE OSD_Timer SHALL display the label "REC ●" in Blood_Crimson followed by the elapsed time in HH:MM:SS format, both in the OSD_Font.
2. THE Static_Build SHALL prerender the OSD_Timer with the elapsed time "00:00:00".
3. WHEN the Header mounts in the browser, THE OSD_Timer SHALL start counting from 00:00:00 and update the displayed elapsed time once per second.
4. THE OSD_Timer SHALL display the number of whole seconds elapsed since the Header mounted, with hours, minutes, and seconds each zero-padded to at least two digits.
5. WHILE the OSD_Timer is running, THE OSD_Timer SHALL blink the "●" indicator with a 1-second period (500 milliseconds visible, 500 milliseconds hidden).
6. WHERE the Reduced_Motion_Preference is set, THE OSD_Timer SHALL display the "●" indicator steadily without blinking while continuing to update the elapsed time.

### Requirement 17: ECG Heartbeat Line

**User Story:** As a user, I want a heartbeat line that flatlines into a steady rhythm once all traps are resurrected, so that I can feel the contract's health change.

#### Acceptance Criteria

1. THE Header SHALL render the ECG_Line as an SVG path that Framer Motion animates by repeatedly drawing `pathLength` from 0 to 1.
2. WHILE the current Clause_List contains at least one Unresurrected_Trap, THE ECG_Line SHALL render a jagged waveform stroked in Blood_Crimson.
3. WHILE the current Clause_List contains zero Unresurrected_Traps, THE ECG_Line SHALL render a steady, evenly spaced waveform stroked in Electric_Mint.
4. WHEN the number of Unresurrected_Traps changes from non-zero to zero or from zero to non-zero, THE ECG_Line SHALL switch to the matching waveform and color within 1 second.
5. THE ECG_Line SHALL expose the accessible label "VITALS CRITICAL" while Unresurrected_Traps remain and "VITALS STABLE" while zero Unresurrected_Traps remain.
6. WHERE the Reduced_Motion_Preference is set, THE ECG_Line SHALL render the fully drawn waveform without the `pathLength` animation.

### Requirement 18: Export Clean Contract

**User Story:** As a user, I want to download the patched contract as a Markdown file, so that I can share the safe version.

#### Acceptance Criteria

1. THE Header SHALL render the Export_Button as a Frame-styled button labeled "EXPORT CLEAN CONTRACT (.MD)".
2. WHEN the user activates the Export_Button, THE Exhumer_UI SHALL download a file named "clause-exhumer-clean-contract.md" with MIME type text/markdown that contains the Clean_Contract_Markdown of the current contract title and current Clause_List.
3. THE Exhumer_UI SHALL generate the export file in the browser without a network request.
4. IF the current Clause_List is empty, THEN THE Export_Button SHALL be disabled.

### Requirement 19: Archive Bar and Sample Loading

**User Story:** As a user, I want one-click buttons for each sample contract, so that I can switch between demo contracts instantly.

#### Acceptance Criteria

1. THE Archive_Bar SHALL render three Frame-styled sample buttons labeled "01 // SAAS MSA", "02 // IP GRAB", and "03 // NET-90", followed by a Frame-styled toggle button labeled "PASTE CUSTOM CONTRACT".
2. WHEN the Exhumer_Page first renders, THE Exhumer_Page SHALL load the first sample from the Sample_Library as the current contract.
3. WHEN the user activates a sample button, THE Exhumer_Page SHALL replace the current Clause_List with a newly parsed Clause_List of that sample's Contract_Text, in which every Clause is unresurrected.
4. THE Exhumer_Page SHALL display the full title of the current contract above the Clause_Stream.
5. THE Archive_Bar SHALL mark the sample button of the current sample with `aria-pressed="true"` and a visible active state, and mark every other sample button with `aria-pressed="false"`.

### Requirement 20: Paste Custom Contract Drawer

**User Story:** As a user, I want to paste my own contract, so that I can exhume traps in a real agreement.

#### Acceptance Criteria

1. WHEN the user activates the "PASTE CUSTOM CONTRACT" toggle, THE Paste_Drawer SHALL switch between the open and closed states.
2. THE Archive_Bar SHALL set `aria-expanded` on the "PASTE CUSTOM CONTRACT" toggle to "true" while the Paste_Drawer is open and to "false" while the Paste_Drawer is closed.
3. WHILE the Paste_Drawer is open, THE Paste_Drawer SHALL display a labeled multi-line text area that accepts up to 100,000 characters and a Frame-styled submit button labeled "EXHUME CONTRACT".
4. WHEN the user activates "EXHUME CONTRACT" with text that contains at least one non-whitespace character, THE Exhumer_Page SHALL replace the current Clause_List with a newly parsed Clause_List of the pasted text and set the current contract title to "CUSTOM CONTRACT".
5. WHEN a pasted contract becomes the current contract, THE Archive_Bar SHALL mark every sample button with `aria-pressed="false"`.
6. WHEN a pasted contract becomes the current contract, THE Paste_Drawer SHALL close.
7. IF the user activates "EXHUME CONTRACT" with text that is empty or contains only whitespace, THEN THE Paste_Drawer SHALL display the message "PASTE CONTRACT TEXT TO EXHUME" and THE Exhumer_Page SHALL keep the current Clause_List unchanged.
8. THE Exhumer_UI SHALL render all Contract_Text and Clause text as plain text, so that HTML or script markup in a pasted contract is displayed literally and is not executed.

### Requirement 21: Two-Column Scrollytelling Layout

**User Story:** As a user, I want the clause stream beside a pinned vital-signs dossier, so that I can watch the score change while I scroll through clauses.

#### Acceptance Criteria

1. WHILE the browser viewport is a Desktop_Viewport, THE Exhumer_Page SHALL render the Clause_Stream as a left column occupying 65% of the content width and the Vital_Signs_Stage as a right column occupying 35% of the content width.
2. WHILE the browser viewport is a Desktop_Viewport, THE Vital_Signs_Stage SHALL stay pinned with sticky positioning 24 pixels (Tailwind `top-6`) from the top of the viewport while the Clause_Stream scrolls.
3. WHILE the browser viewport is narrower than 1024 CSS pixels, THE Exhumer_Page SHALL stack the Vital_Signs_Stage above the Clause_Stream in a single full-width column.

### Requirement 22: Clause Stream Cards

**User Story:** As a user, I want every clause shown as a numbered framed card, so that I can read the contract clause by clause.

#### Acceptance Criteria

1. THE Clause_Stream SHALL render one Clause_Card per Clause in the current Clause_List, in Clause_List order.
2. THE Clause_Card SHALL render as a Frame and display the Clause's 1-based number, zero-padded to at least two digits, in the OSD_Font.
3. WHEN a Clause is not a Trap_Clause, THE Clause_Card SHALL display the Clause `text` with a Bone_White border at reduced opacity and no animation.
4. WHEN the current Clause_List contains zero Trap_Clauses, THE Clause_Stream SHALL display the notice "NO BURIED TRAPS DETECTED" above the first Clause_Card.

### Requirement 23: Trap Clause Card

**User Story:** As a user, I want trap clauses to look visibly corrupted and explain their danger, so that buried traps stand out from safe clauses.

#### Acceptance Criteria

1. WHILE a Trap_Clause is unresurrected, THE Clause_Card SHALL render with a Blood_Crimson border.
2. WHILE a Trap_Clause is unresurrected, THE Clause_Card SHALL display the `trapTitle`, the `severity`, the original Clause `text`, and the `plainEnglishWarning`.
3. WHILE a Trap_Clause is unresurrected, THE Clause_Card SHALL display an exposure badge showing `exposureDollars` formatted as US dollars with comma thousands separators and no decimal places (for example "$48,000").
4. WHILE a Trap_Clause is unresurrected, THE Clause_Card SHALL apply a looping Framer Motion VHS horizontal tracking glitch that shifts the card horizontally by at most 3 pixels.
5. WHILE a Trap_Clause is unresurrected, THE Clause_Card SHALL display a button labeled "RESURRECT CLAUSE".
6. WHERE the Reduced_Motion_Preference is set, THE Clause_Card SHALL render Unresurrected_Traps without the VHS tracking glitch.

### Requirement 24: Resurrect Clause Interaction

**User Story:** As a user, I want a single click to flip a trap card into its safe counter-redline, so that I can patch clauses one at a time.

#### Acceptance Criteria

1. WHEN the user activates the "RESURRECT CLAUSE" button on a Clause_Card, THE Exhumer_Page SHALL replace the current Clause_List with the Exhumer_Engine resurrect result for that Clause `id`.
2. WHEN a Trap_Clause becomes resurrected, THE Clause_Card SHALL play a Framer Motion flip animation about the card's vertical axis that completes within 700 milliseconds.
3. WHILE a Trap_Clause is resurrected, THE Clause_Card SHALL render with an Electric_Mint border and display the `counterRedline` in place of the original Clause `text`.
4. WHILE a Trap_Clause is resurrected, THE Clause_Card SHALL display the status label "RESURRECTED" in Electric_Mint in place of the "RESURRECT CLAUSE" button.
5. WHERE the Reduced_Motion_Preference is set, THE Clause_Card SHALL switch to the resurrected appearance without the flip animation.

### Requirement 25: Vital Signs Stage and Survival Score Display

**User Story:** As a user, I want an animated Survival Score in a pinned dossier, so that I see my progress after every resurrection.

#### Acceptance Criteria

1. THE Vital_Signs_Stage SHALL render as a Frame with the heading "VITAL SIGNS" in the Display_Font.
2. THE Score_Display SHALL show the Survival_Score of the current Clause_List as an integer from 0 to 100 in the OSD_Font.
3. WHEN the Survival_Score changes, THE Score_Display SHALL animate the displayed number from the previous value to the new value within 1000 milliseconds and finish on the exact new Survival_Score.
4. WHILE the current Clause_List contains at least one Unresurrected_Trap, THE Score_Display SHALL render the Survival_Score in Blood_Crimson.
5. WHILE the current Clause_List contains zero Unresurrected_Traps, THE Score_Display SHALL render the Survival_Score in Electric_Mint.
6. WHERE the Reduced_Motion_Preference is set, THE Score_Display SHALL show the new Survival_Score immediately without the count animation.

### Requirement 26: Dollar Risk Neutralized Display

**User Story:** As a user, I want to see how many dollars of risk I have neutralized, so that the value of each resurrection is concrete.

#### Acceptance Criteria

1. THE Vital_Signs_Stage SHALL display the label "DOLLAR RISK NEUTRALIZED" and the Dollar_Risk_Neutralized of the current Clause_List, formatted as US dollars with comma thousands separators and no decimal places, in the OSD_Font.
2. WHEN the current Clause_List changes, THE Vital_Signs_Stage SHALL display the Dollar_Risk_Neutralized of the new Clause_List.

### Requirement 27: Live SHA-256 Certificate

**User Story:** As a user, I want a live SHA-256 certificate of the current contract state, so that I can prove which version I reviewed.

#### Acceptance Criteria

1. THE Certificate_Display SHALL display the label "SHA-256 CERTIFICATE" and the Audit_Hash of the current Contract_Text and current Clause_List in the OSD_Font.
2. WHEN the current Contract_Text or any `isResurrected` value in the current Clause_List changes, THE Certificate_Display SHALL request a new Audit_Hash from the Exhumer_Engine.
3. WHILE an Audit_Hash computation is pending, THE Certificate_Display SHALL display the text "COMPUTING…".
4. WHEN Audit_Hash computations overlap, THE Certificate_Display SHALL display only the Audit_Hash computed for the most recent Contract_Text and Clause_List state.
5. THE Certificate_Display SHALL wrap the 64-character Audit_Hash inside the Frame, so that the Audit_Hash stays within the Frame at viewport widths of 320 CSS pixels and wider.
6. IF the Exhumer_Engine rejects an Audit_Hash computation, THEN THE Certificate_Display SHALL display the text "HASH UNAVAILABLE: WEB CRYPTO REQUIRES A SECURE CONTEXT".

### Requirement 28: PBT Badge and Resurrect All

**User Story:** As a user, I want to resurrect every trap with one click and see that the engine is property-tested, so that I can patch the whole contract quickly and trust the result.

#### Acceptance Criteria

1. THE Vital_Signs_Stage SHALL display a Frame-styled badge with the text "fast-check PBT VERIFIED".
2. THE Vital_Signs_Stage SHALL display a Frame-styled button labeled "RESURRECT ALL TRAPS".
3. WHEN the user activates the "RESURRECT ALL TRAPS" button, THE Exhumer_Page SHALL replace the current Clause_List with the Exhumer_Engine resurrect-all result.
4. WHILE the current Clause_List contains zero Unresurrected_Traps, THE Vital_Signs_Stage SHALL disable the "RESURRECT ALL TRAPS" button.

### Requirement 29: Keyboard Accessibility

**User Story:** As a keyboard user, I want every control to be reachable and operable without a mouse, so that I can use the tool fully.

#### Acceptance Criteria

1. THE Exhumer_UI SHALL implement every interactive control as a native button or textarea element that is reachable with the Tab key and operable with the keyboard.
2. WHEN an interactive control receives keyboard focus, THE Exhumer_UI SHALL display a visible focus outline on that control.

### Requirement 30: Architecture Boundaries and Build Verification

**User Story:** As a developer, I want logic kept in lib/ and UI kept in components/, and the full app verified by a clean static build, so that the codebase stays maintainable and deployable.

#### Acceptance Criteria

1. THE Exhumer_UI SHALL obtain Clause parsing, trap detection, Resurrection, the Survival_Score, the Dollar_Risk_Neutralized, the Audit_Hash, and the Clean_Contract_Markdown from the Exhumer_Engine, and the sample contracts from the Sample_Library.
2. THE Exhumer_UI SHALL place the Header and every other UI component, apart from app/layout.tsx and app/page.tsx, under the components/ folder.
3. WHEN `npm run build` runs after all Exhumer_UI files are in place, THE Static_Build SHALL complete with zero errors and write an out/index.html that contains the prerendered Exhumer_Page with the "CLAUSE-EXHUMER" headline.
4. WHILE the Exhumer_UI runs from the Static_Build, THE Exhumer_UI SHALL make network requests only for the Static_Build's own assets.
