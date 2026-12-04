# Clause-Exhumer

A fast, zero-server contract auditing and resurrection tool built with Kiro.

Clause-Exhumer scans agreements right inside your browser, flags buried predatory clauses with exact dollar exposure, and lets you swap them out for balanced counter-redlines in a single click—without sending a single word to an external server or LLM.

Want to check a SaaS vendor agreement for hidden auto-renewals? Audit a freelance contract before a client claims your pre-existing code? Or paste a custom NDA and export a clean, ready-to-sign Markdown redline with a live SHA-256 audit hash? Load a contract, resurrect the traps, and download your clean version in seconds.

* **Live App:** `https://clause-exhumer.onrender.com`
* **Demo Video:** `https://youtu.be/<YOUR-VIDEO-ID>`
* **License:** MIT

---

## Built-In Contract Samples Ready to Test

Clause-Exhumer ships with three realistic agreements in the Archive Bar so you can test the engine immediately:

### 1. Predatory SaaS Vendor MSA (`Sample 01`)
A software vendor agreement loaded with **$48,000** in uncapped indemnification, silent annual auto-renewal, and unilateral termination rights.

### 2. Freelance Work-for-Hire IP Grab (`Sample 02`)
A client services contract containing a **$25,000** unilateral IP assignment clause that tries to claim your prior tools, frameworks, and background materials.

### 3. Agency Net-90 & Non-Compete (`Sample 03`)
A marketing and retainer contract bundling a **$15,000** Net-90 payment delay with a **$40,000** multi-year non-compete restriction (**$55,000** total exposure).

---

## Get Started with Clause-Exhumer

### 1. Clone and Run Locally

```bash
git clone [https://github.com/](https://github.com/)<YOUR-USERNAME>/clause-exhumer.git
cd clause-exhumer
npm install --legacy-peer-deps
npm run dev
```

Open `http://localhost:3000` in your browser. Everything executes locally in browser memory with zero backend setup or API keys required.

### 2. Audit and Resurrect a Contract
1. Click **Sample 01**, **Sample 02**, or **Sample 03** in the top Archive Bar (or click **Paste Custom Contract** to drop in your own text).
2. Review the flagged red cards in the **Clause Stream**—each trap shows its severity, dollar exposure, and a plain-English breakdown.
3. Click **Resurrect Clause** on an individual trap (or **Resurrect All Traps** in the Vital Signs panel) to replace the predatory text with balanced counter-redline wording.
4. Watch the **Survival Score** climb to `100`, the **ECG waveform** shift from crimson to mint, and the **SHA-256 Audit Certificate** update in real time.
5. Click **Export Clean Contract (.md)** in the header to download the rewritten agreement.

### 3. Leverage Kiro's Superpowers

This project was built inside the Kiro IDE using its spec-driven workflow and automation guardrails:

* **Specs (`.kiro/specs/clause-exhumer/`)**
  Kiro compiled EARS-formatted requirements (`requirements.md`) into 19 formal correctness properties (`design.md`) and an ordered implementation checklist (`tasks.md`), ensuring every parsing rule, dollar calculation, and score boundary was defined before UI assembly.
* **Steering Docs (`.kiro/steering/rules.md`)**
  Guides Kiro to enforce a pure static export (`output: "export"`), zero network calls, deterministic browser-only execution, and clean separation between the parsing engine (`lib/exhumer.ts`) and React UI components.
* **Hooks (`.kiro/hooks/pbt-guard.json`)**
  Automatically triggers the property-based test suite whenever `lib/exhumer.ts` is edited so no change can silently break an invariant.

### 4. Run the Property-Based Test Suite

Verify all 19 mathematical invariants (500 randomized contract inputs per property, 34 total passing tests) using Vitest and `fast-check`:

```bash
npx vitest run
```

### 5. Build the Static Production Bundle

```bash
npm run build
```

This generates the static `out/` directory ready for zero-cost hosting on Render Static Sites or any CDN.

---

## Architecture Pipeline

```mermaid
flowchart LR
    A[Contract Input<br/>3 Preset Samples or Custom Paste] --> B[Clause Tokenizer<br/>lib/exhumer.ts]
    B --> C[6 Deterministic Trap Detectors<br/>& Dollar Exposure Extractor]
    C --> D[Severity-Weighted 0-100<br/>Survival Score Engine]
    D --> E[One-Click Clause Resurrection<br/>Balanced Counter-Redlines]
    E --> F[Web Crypto SHA-256 Hash<br/>& Clean .md Export]
```

---

## Pre-Defined Trap Detectors

| Trap Category | What It Catches | Resurrection Action |
| :--- | :--- | :--- |
| **Unilateral IP Assignment** | Claims ownership over prior tools, background IP, or pre-existing work | Carves out pre-existing IP and limits assignment strictly to paid deliverables |
| **Uncapped Indemnification** | Unlimited "hold harmless" liability with no financial ceiling | Caps liability at total fees paid under the agreement and excludes consequential damages |
| **Silent Auto-Renewal** | Automatic multi-year or annual rollover without explicit consent | Converts renewal to mutual written opt-in with 30-day notice |
| **Net-90+ Payment Delay** | Payment windows of 90+ days (both numeric and written words) | Resets payment terms to standard Net-30 with late-fee protection |
| **Multi-Year Non-Compete** | Broad post-termination restrictions blocking future client work | Narrows scope to direct confidential misuse and removes post-term work bans |
| **Unilateral Termination** | Lets one party cancel at any time without cause or compensation | Requires 14-day written notice and full payment for work completed to date |
