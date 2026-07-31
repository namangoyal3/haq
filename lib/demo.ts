// Haq — two canned personas. Both run through the REAL engine (buildResult), so every number is genuine.
// The Claude candidate lists deliberately include a wrong state-bound scheme so the engine overrules it live.

import { buildResult } from "@/lib/verify";
import type { CitizenProfile, ClarifyingQuestion, DemoPersona, HaqResult } from "@/types/contract";

interface Persona {
  profile: CitizenProfile;
  claudeCandidateIds: string[]; // what the model proposed (incl. one the engine will overrule)
  question: ClarifyingQuestion; // the INTERVIEW beat the agent asks
  language: string;
}

const RAVI: Persona = {
  profile: {
    name: "Ravi Kumar",
    age: 27,
    gender: "male",
    domicileState: "Bihar",
    workState: "Karnataka",
    area: "urban",
    caste: "OBC",
    monthlyIncome: 14000,
    worksInUnorganisedSector: true,
    isEPFOmember: false,
    isESICmember: false,
    isNPSmember: false,
    isIncomeTaxPayer: false,
    isGovtEmployee: false,
    occupation: "gig delivery rider, weekend street vending",
    registeredOnStateWelfareBoard: false,
    ownsCultivableLand: false,
    ownsPuccaHouse: false,
    girlChildUnder10: false,
    isPregnantOrLactating: false,
    hasAadhaar: true,
    story:
      "I'm Ravi, 27. I'm from a village in Bihar but I ride for Swiggy in Bengaluru. I make about ₹14,000 a month. No PF, no company benefits. On weekends I sell snacks from a cart. I've never filled a government form.",
  },
  // Note: 'ka-gig-welfare' is the trap — a Bengaluru human agent would push it; the engine overrules it.
  claudeCandidateIds: ["e-shram", "pm-sym", "ka-gig-welfare", "pm-svanidhi", "pmay", "mudra"],
  question: {
    field: "worksInUnorganisedSector",
    question: "Ravi — do you get EPF or ESIC from Swiggy or any employer, or are you fully informal?",
    why: "This one fact decides e-Shram and PM-SYM — his two largest lifelong entitlements.",
  },
  language: "en",
};

const SUNITA: Persona = {
  profile: {
    name: "Sunita Devi",
    age: 34,
    gender: "female",
    domicileState: "Bihar",
    workState: "Bihar",
    area: "rural",
    caste: "SC",
    annualHouseholdIncome: 85000,
    monthlyIncome: 7000,
    belowPovertyLine: true,
    worksInUnorganisedSector: true,
    isIncomeTaxPayer: false,
    isGovtEmployee: false,
    isEPFOmember: false,
    isESICmember: false,
    isNPSmember: false,
    occupation: "marginal farmer",
    ownsCultivableLand: true,
    ownsPuccaHouse: false,
    girlChildUnder10: true,
    isPregnantOrLactating: false,
    hasAadhaar: true,
    isInAwaasPlusList: true,
    hasExistingLpgConnection: false,
    story:
      "I'm Sunita, 34, from a village in Bihar. We have about 1.2 acres where we grow paddy. My husband does daily-wage work. We earn maybe ₹85,000 a year. I have a daughter, she is 8 and in school.",
  },
  claudeCandidateIds: ["pm-kisan", "ssy", "pmuy", "pmay", "pmfby", "vay-vandana"], // vay-vandana is the trap (age 34)
  question: {
    field: "ownsCultivableLand",
    question: "Sunita — is the 1.2 acres recorded in your family's name in the land records?",
    why: "Land ownership decides PM-KISAN (₹6,000/yr) and crop insurance under PMFBY.",
  },
  language: "en",
};

const PERSONAS: Record<DemoPersona, Persona> = { ravi: RAVI, sunita: SUNITA };

export function demoFor(persona: DemoPersona = "ravi"): HaqResult {
  const p = PERSONAS[persona];
  return buildResult(p.profile, p.claudeCandidateIds, p.language, p.question);
}

export const demoRavi = demoFor("ravi");
export const demoSunita = demoFor("sunita");
