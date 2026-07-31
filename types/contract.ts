// Haq — the domain contract. Single source of truth for every module.
// Principle: AI proposes, code verifies. The model never owns a verdict, a rupee, or this schema.

export type ResultSource = "cloud" | "demo";
export type Caste = "GEN" | "OBC" | "SC" | "ST";
export type Gender = "female" | "male" | "other";
export type Area = "rural" | "urban";
export type Verdict = "eligible" | "ineligible" | "need_info";

// Central schemes port across states; state-bound schemes require domicile/registration in that state.
export type Portability = "central-portable" | "state-bound";

// Everything the interview collects. Almost all optional — the agent fills gaps by asking.
export interface CitizenProfile {
  name?: string;
  age?: number;
  gender?: Gender;
  domicileState?: string; // home state (where they are "from") — governs state-bound entitlements
  workState?: string; // where they currently live/work — may differ (migrant)
  area?: Area;
  caste?: Caste;
  annualHouseholdIncome?: number; // ₹
  monthlyIncome?: number; // ₹
  belowPovertyLine?: boolean;
  occupation?: string; // free text, e.g. "gig delivery rider"
  worksInUnorganisedSector?: boolean;
  ownsCultivableLand?: boolean;
  ownsPuccaHouse?: boolean;
  isIncomeTaxPayer?: boolean;
  isEPFOmember?: boolean;
  isESICmember?: boolean;
  isNPSmember?: boolean;
  isGovtEmployee?: boolean;
  registeredOnStateWelfareBoard?: boolean; // e.g. Karnataka gig/unorganised worker board
  liveBirthCount?: number;
  isPregnantOrLactating?: boolean;
  girlChildUnder10?: boolean;
  hasAadhaar?: boolean;
  isInAwaasPlusList?: boolean; // PMAY-G / SECC list self-attestation
  hasExistingLpgConnection?: boolean; // PMUY requires the household to have none
  institutionalDelivery?: boolean; // JSY pays only on delivery at a govt/accredited facility
  story?: string; // the raw life story the citizen typed or spoke
}

// One scheme's machine-checkable definition, encoded in code (data/schemes.md is the source).
export interface Scheme {
  id: string;
  name: string;
  ministry: string;
  portability: Portability;
  sourceUrl: string; // official citation
  channel: string; // how/where to apply
  documents: string[];
  // pure, deterministic eligibility check — the sole source of truth
  evaluate: (p: CitizenProfile) => SchemeEvaluation;
}

// The engine's verdict for one scheme against one profile.
export interface SchemeEvaluation {
  verdict: Verdict;
  benefitLabel: string; // "₹6,000/yr (3×₹2,000)"
  annualValue: number; // ₹/yr, code-computed (0 if none)
  oneTimeValue: number; // ₹, one-time/loan ceiling, code-computed (0 if none)
  reason: string; // plain-language, cites the deciding rule (the evidence chain)
  citedRule: string; // the exact machine rule, e.g. "age>=70 (universal, no income test)"
  missingFields: (keyof CitizenProfile)[]; // for need_info
}

// A scheme verdict as surfaced to the UI (evaluation + provenance + whether Claude proposed it).
export interface SchemeVerdict extends SchemeEvaluation {
  schemeId: string;
  schemeName: string;
  ministry: string;
  portability: Portability;
  documents: string[];
  channel: string;
  sourceUrl: string;
  claudeProposed: boolean; // did the model surface this candidate? feeds the eval number
  engineOverruledClaude: boolean; // Claude proposed it but the engine rejected it — the "moment"
}

// The one clarifying question the agent asks (active elicitation).
export interface ClarifyingQuestion {
  field: keyof CitizenProfile;
  question: string; // in the user's language
  why: string; // "changes eligibility for PM-SYM and e-Shram"
}

// The falsifiable end state: a pre-filled application for an eligible scheme.
export interface FilledApplication {
  schemeId: string;
  schemeName: string;
  formTitle: string;
  fields: { label: string; value: string }[]; // pre-filled from the profile
  documentChecklist: { doc: string; haveIt: boolean }[];
  nextStep: string; // where/how to submit
}

// Code-computed impact stats — the eval number on screen. Every value derived in code.
export interface HaqStats {
  proposedByClaude: number;
  verifiedEligible: number;
  rejectedByEngine: number; // ineligible verdicts
  overruledClaude: number; // Claude proposed, engine rejected
  needInfo: number;
  totalAnnualValue: number; // ₹/yr, summed in code
  totalOneTimeValue: number; // ₹, summed in code
  enginePrecision: number; // verifiedEligible / max(1, proposedByClaude), 0..1
}

export interface HaqResult {
  profile: CitizenProfile; // the normalized/enriched profile the engine used
  clarifyingQuestion?: ClarifyingQuestion; // present when the agent needs the one decisive fact
  verdicts: SchemeVerdict[]; // eligible first, then need_info, then ineligible
  filledApplications: FilledApplication[]; // for eligible schemes
  stats: HaqStats;
  language: string; // 'en' | 'hi' | 'kn'
  narrative: string; // one-line plain-language summary of what the agent did
}

// ---- request / response envelope (generic) ----

export type DemoPersona = "ravi" | "sunita";

export interface GenerateRequest {
  profile: CitizenProfile;
  answeredField?: { field: keyof CitizenProfile; value: unknown }; // answer to a prior clarifying Q
  mode?: "live" | "demo";
  demoPersona?: DemoPersona;
  language?: string;
}

export type GenerateResponse =
  | { ok: true; source: ResultSource; result: HaqResult; notes: string[]; fellBackFromLive: boolean }
  | { ok: false; error: string };
