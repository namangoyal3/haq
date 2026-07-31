// Haq — the verification layer. Runs the deterministic corpus and owns every number the UI shows.
// Claude's candidate list is only a hint; this file decides eligibility and recomputes all rupees.

import { SCHEMES } from "@/lib/rules";
import type {
  CitizenProfile, ClarifyingQuestion, FilledApplication, HaqResult, HaqStats, SchemeVerdict,
} from "@/types/contract";

// Human-readable clarifying questions per profile field (deterministic active-elicitation fallback).
const QUESTION: Partial<Record<keyof CitizenProfile, string>> = {
  ownsCultivableLand: "Do you own any cultivable land in your name?",
  worksInUnorganisedSector: "Do you work in the informal / unorganised sector (no EPF, no fixed employer)?",
  monthlyIncome: "Roughly what is your monthly income?",
  annualHouseholdIncome: "Roughly what is your family's total yearly income?",
  age: "How old are you?",
  gender: "What is your gender?",
  belowPovertyLine: "Is your household on the BPL (below poverty line) list?",
  girlChildUnder10: "Do you have a girl child under the age of 10?",
  isPregnantOrLactating: "Are you currently pregnant or a recent mother?",
  ownsPuccaHouse: "Does your household already own a pucca (permanent) house?",
  caste: "Which social category do you belong to — General, OBC, SC or ST?",
  domicileState: "Which state are you from (your home / domicile state)?",
  hasExistingLpgConnection: "Does your household already have an LPG gas connection?",
  institutionalDelivery: "Will you deliver (or did you deliver) at a government or accredited health facility?",
  liveBirthCount: "How many living children do you have, counting this one?",
  isInAwaasPlusList: "Is your household on the Awaas+ / SECC list for housing assistance?",
};

export function verify(profile: CitizenProfile, claudeCandidateIds: string[]): SchemeVerdict[] {
  const proposed = new Set(claudeCandidateIds);
  const verdicts: SchemeVerdict[] = SCHEMES.map((s) => {
    const e = s.evaluate(profile);
    const claudeProposed = proposed.has(s.id);
    return {
      ...e,
      schemeId: s.id,
      schemeName: s.name,
      ministry: s.ministry,
      portability: s.portability,
      documents: s.documents,
      channel: s.channel,
      sourceUrl: s.sourceUrl,
      claudeProposed,
      engineOverruledClaude: claudeProposed && e.verdict === "ineligible",
    };
  });
  return orderVerdicts(verdicts);
}

const rank = { eligible: 0, need_info: 1, ineligible: 2 } as const;

function orderVerdicts(v: SchemeVerdict[]): SchemeVerdict[] {
  return [...v].sort((a, b) => {
    if (rank[a.verdict] !== rank[b.verdict]) return rank[a.verdict] - rank[b.verdict];
    const va = a.annualValue + a.oneTimeValue;
    const vb = b.annualValue + b.oneTimeValue;
    return vb - va;
  });
}

export function computeStats(verdicts: SchemeVerdict[]): HaqStats {
  const eligible = verdicts.filter((v) => v.verdict === "eligible");
  const proposed = verdicts.filter((v) => v.claudeProposed);
  const proposedEligible = proposed.filter((v) => v.verdict === "eligible");
  return {
    proposedByClaude: proposed.length,
    verifiedEligible: eligible.length,
    rejectedByEngine: verdicts.filter((v) => v.verdict === "ineligible").length,
    overruledClaude: verdicts.filter((v) => v.engineOverruledClaude).length,
    needInfo: verdicts.filter((v) => v.verdict === "need_info").length,
    totalAnnualValue: eligible.reduce((s, v) => s + v.annualValue, 0),
    totalOneTimeValue: eligible.reduce((s, v) => s + v.oneTimeValue, 0),
    // precision of Claude's proposals: of what it proposed, how much the engine confirmed eligible.
    enginePrecision: proposed.length ? proposedEligible.length / proposed.length : 1,
  };
}

// Deterministic active-elicitation: the ONE missing field that unblocks the most schemes.
export function pickClarifyingQuestion(
  profile: CitizenProfile,
  verdicts: SchemeVerdict[]
): ClarifyingQuestion | undefined {
  const counts = new Map<keyof CitizenProfile, string[]>();
  for (const v of verdicts) {
    if (v.verdict !== "need_info") continue;
    for (const f of v.missingFields) {
      if (!QUESTION[f]) continue;
      counts.set(f, [...(counts.get(f) ?? []), v.schemeName]);
    }
  }
  let best: { field: keyof CitizenProfile; schemes: string[] } | undefined;
  for (const [field, schemes] of counts) {
    if (!best || schemes.length > best.schemes.length) best = { field, schemes };
  }
  if (!best) return undefined;
  return {
    field: best.field,
    question: QUESTION[best.field]!,
    why: `Answering this decides eligibility for ${best.schemes.slice(0, 3).join(", ")}${best.schemes.length > 3 ? ` and ${best.schemes.length - 3} more` : ""}.`,
  };
}

// Build a pre-filled application for an eligible scheme (the falsifiable end state).
export function buildFilledApplication(profile: CitizenProfile, v: SchemeVerdict): FilledApplication {
  const fields: { label: string; value: string }[] = [];
  const put = (label: string, value?: string | number | boolean) => {
    if (value !== undefined && value !== null && value !== "") fields.push({ label, value: String(value) });
  };
  put("Full name", profile.name);
  put("Age", profile.age);
  put("Gender", profile.gender);
  put("Home state (domicile)", profile.domicileState);
  put("Current work state", profile.workState);
  put("Occupation", profile.occupation);
  put("Monthly income (₹)", profile.monthlyIncome);
  put("Category", profile.caste);
  put("Aadhaar available", profile.hasAadhaar ? "Yes" : undefined);
  put("Scheme", v.schemeName);
  put("Benefit applied for", v.benefitLabel);

  return {
    schemeId: v.schemeId,
    schemeName: v.schemeName,
    formTitle: `${v.schemeName} — application`,
    fields,
    documentChecklist: v.documents.map((doc) => ({ doc, haveIt: /aadhaar/i.test(doc) ? !!profile.hasAadhaar : false })),
    nextStep: `Submit at: ${v.channel}`,
  };
}

// Assemble the full result from a profile + Claude's candidate hints. This is the only place a HaqResult is born.
export function buildResult(
  profile: CitizenProfile,
  claudeCandidateIds: string[],
  language: string,
  claudeQuestion?: ClarifyingQuestion
): HaqResult {
  const verdicts = verify(profile, claudeCandidateIds);
  const stats = computeStats(verdicts);
  const clarifyingQuestion = claudeQuestion ?? pickClarifyingQuestion(profile, verdicts);
  const filledApplications = verdicts
    .filter((v) => v.verdict === "eligible")
    .map((v) => buildFilledApplication(profile, v));

  const overruled = verdicts.find((v) => v.engineOverruledClaude);
  const narrative = overruled
    ? `Verified ${stats.verifiedEligible} schemes as eligible and overruled ${stats.overruledClaude} of Claude's proposals — including ${overruled.schemeName}, which does not port across states.`
    : `Verified ${stats.verifiedEligible} eligible schemes worth ₹${(stats.totalAnnualValue + stats.totalOneTimeValue).toLocaleString("en-IN")} against ${verdicts.length} encoded schemes.`;

  return { profile, clarifyingQuestion, verdicts, filledApplications, stats, language, narrative };
}
