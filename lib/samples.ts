/**
 * Clause-Exhumer sample contracts.
 *
 * Each sample's text is an embedded string constant, so loading one needs no
 * network or file-system access. Clauses are separated by blank lines, which
 * is how `parseContract` in `lib/exhumer.ts` splits them. The wording of each
 * clause is tuned to the engine's detection patterns:
 *
 * - Sample 01: Uncapped Indemnification ($48,000), Silent Auto-Renewal,
 *   Unilateral Termination.
 * - Sample 02: Unilateral IP Assignment.
 * - Sample 03: Net-90 Payment Delay, Perpetual Non-Compete.
 */

export interface Sample {
  /** Stable unique id. */
  id: string;
  /** Full title shown above the clause stream. */
  title: string;
  /** Short label for the archive-bar button. */
  shortLabel: string;
  /** Embedded Contract_Text. */
  text: string;
}

const SAAS_MSA_TEXT = [
  `MASTER SERVICES AGREEMENT
This Master Services Agreement (the "Agreement") is entered into between NorthPeak Software, Inc. ("Vendor") and the customer identified in the Order Form ("Customer").`,

  `1. Services. Vendor will provide Customer with access to the hosted analytics platform described in the Order Form for the duration of the Subscription Term.`,

  `2. Fees. Customer will pay the annual subscription fee stated in the Order Form. Vendor invoices the fee once per year in advance.`,

  `3. Support. Vendor will provide email support to Customer from Monday through Friday, excluding public holidays.`,

  `4. Indemnification. Customer shall indemnify, defend, and hold harmless Vendor from any and all claims, damages, losses, and expenses arising from Customer's use of the platform. Customer's liability under this Section is not subject to any limit and may exceed the $48,000 annual subscription fee.`,

  `5. Renewal. The Subscription Term renews automatically for successive one-year terms. Customer may stop the renewal only by giving written notice at least 120 days before the end of the then-current term.`,

  `6. Termination. Vendor may terminate this Agreement at any time, at its sole discretion, without cause and without notice. Customer may terminate only for an uncured material breach by Vendor.`,

  `7. Governing Law. This Agreement is governed by the laws of the State of Delaware.`,

  `8. Entire Agreement. This Agreement and the Order Form are the entire agreement between the parties and replace all earlier discussions about the platform.`,
].join("\n\n");

const IP_GRAB_TEXT = [
  `FREELANCE SERVICES AGREEMENT
This Agreement is made between BrightLoop Media LLC ("Client") and the freelancer named in the Statement of Work ("Contractor").`,

  `1. Services. Contractor will design and deliver the marketing website described in the Statement of Work.`,

  `2. Fees. Client will pay Contractor the fixed project fee in three milestone installments. Each installment is due within 14 days after the milestone is delivered.`,

  `3. Work Product. Contractor hereby assigns to Client all right, title, and interest in all intellectual property and work product that Contractor creates during the term of this Agreement, whether or not it relates to the services. This includes all pre-existing materials that Contractor uses and any work that Contractor creates outside the scope of the engagement.`,

  `4. Revisions. Contractor will provide up to two rounds of revisions on each milestone deliverable.`,

  `5. Independent Contractor. Contractor is an independent contractor and is responsible for their own taxes, tools, and equipment.`,

  `6. Confidentiality. Each party will keep the other party's non-public business information confidential.`,

  `7. Governing Law. This Agreement is governed by the laws of the State of California.`,
].join("\n\n");

const NET90_TEXT = [
  `CREATIVE AGENCY SERVICES AGREEMENT
This Agreement is made between Meridian Creative Agency, Inc. ("Agency") and the independent contractor named in the Project Brief ("Contractor").`,

  `1. Scope. Contractor will produce monthly creative assets and campaign reports for Agency's accounts, as described in the Project Brief.`,

  `2. Payment. Agency will pay each invoice on Net-90 terms. Payment is due ninety (90) days after Agency receives the invoice, regardless of when Agency is paid by its own clients.`,

  `3. Non-Competition. For five (5) years after this Agreement ends, Contractor shall not work for any competitor of Agency or solicit any client of Agency, anywhere in the world.`,

  `4. Deliverables. Contractor will deliver each asset to Agency's account team through the shared project folder.`,

  `5. Independent Contractor. Contractor is an independent contractor and is responsible for their own taxes, tools, and equipment.`,

  `6. Confidentiality. Each party will keep the other party's non-public business information confidential.`,

  `7. Governing Law. This Agreement is governed by the laws of the State of New York.`,
].join("\n\n");

export const SAMPLES: readonly Sample[] = [
  {
    id: "saas-msa",
    title: "01 // PREDATORY SAAS VENDOR MSA ($48,000 LIABILITY TRAP)",
    shortLabel: "01 // SAAS MSA",
    text: SAAS_MSA_TEXT,
  },
  {
    id: "ip-grab",
    title: "02 // FREELANCE WORK-FOR-HIRE IP GRAB CONTRACT",
    shortLabel: "02 // IP GRAB",
    text: IP_GRAB_TEXT,
  },
  {
    id: "net-90",
    title: "03 // AGENCY NET-90 & 5-YEAR NON-COMPETE AGREEMENT",
    shortLabel: "03 // NET-90",
    text: NET90_TEXT,
  },
];
