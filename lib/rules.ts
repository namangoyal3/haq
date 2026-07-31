// Haq — the deterministic scheme corpus. THE source of truth.
// Every eligibility predicate and every rupee amount is computed here, in code. Claude never owns these.
// Source data + citations: data/schemes.md (verified current, 2024–2025 updates baked in).

import type { CitizenProfile, Scheme, SchemeEvaluation, Verdict } from "@/types/contract";

// ---- small helpers ----

const has = <T,>(v: T | undefined | null): v is T => v !== undefined && v !== null;

function evaluation(
  verdict: Verdict,
  benefitLabel: string,
  citedRule: string,
  reason: string,
  opts: { annualValue?: number; oneTimeValue?: number; missingFields?: (keyof CitizenProfile)[] } = {}
): SchemeEvaluation {
  return {
    verdict,
    benefitLabel,
    citedRule,
    reason,
    annualValue: opts.annualValue ?? 0,
    oneTimeValue: opts.oneTimeValue ?? 0,
    missingFields: opts.missingFields ?? [],
  };
}

// JSY: mothers in Low-Performing States are universally eligible; elsewhere only BPL/SC/ST.
const LOW_PERFORMING_STATES = new Set([
  "uttar pradesh", "uttarakhand", "bihar", "jharkhand", "madhya pradesh",
  "chhattisgarh", "assam", "rajasthan", "odisha", "jammu and kashmir",
]);

const norm = (s?: string) => (s ?? "").trim().toLowerCase();

// PM-KISAN exclusions (any true → ineligible), applied family-wide.
// ponytail: models the 2 exclusions our profile can express; the other official exclusions
// (institutional landholder, constitutional-post holder, high pensioner, practicing professional)
// have no CitizenProfile field yet — add fields + checks before quoting eligibility to those edge cases.
function pmKisanExcluded(p: CitizenProfile): string | null {
  if (p.isIncomeTaxPayer) return "income-tax payer (self or spouse) is excluded";
  if (p.isGovtEmployee) return "serving/retired govt employees are excluded (except Class-IV/Group-D)";
  return null;
}

// ---- the corpus ----

export const SCHEMES: Scheme[] = [
  // ---------------- FARMER ----------------
  {
    id: "pm-kisan",
    name: "PM-KISAN",
    ministry: "Agriculture & Farmers Welfare",
    portability: "central-portable",
    sourceUrl: "https://pmkisan.gov.in",
    channel: "pmkisan.gov.in / CSC / local agriculture office",
    documents: ["Aadhaar", "Land ownership record (Record of Rights / Khasra)", "Aadhaar-linked bank account", "Mobile for eKYC"],
    evaluate: (p) => {
      if (!has(p.ownsCultivableLand))
        return evaluation("need_info", "₹6,000/yr (3×₹2,000)", "requires cultivable land in own name", "Need to know if you own cultivable land.", { missingFields: ["ownsCultivableLand"] });
      if (!p.ownsCultivableLand)
        return evaluation("ineligible", "₹6,000/yr (3×₹2,000)", "landholding farmer families only", "PM-KISAN is only for families that own cultivable land. There is no landholding-size cap, but land ownership is required.");
      const ex = pmKisanExcluded(p);
      if (ex) return evaluation("ineligible", "₹6,000/yr (3×₹2,000)", ex, `Excluded: ${ex}.`);
      if (!has(p.isIncomeTaxPayer) || !has(p.isGovtEmployee))
        return evaluation("need_info", "₹6,000/yr (3×₹2,000)", "must not be an income-tax payer or govt employee", "Need to know if anyone in the family is an income-tax payer or a govt employee — both are excluded from PM-KISAN.", { missingFields: [...(!has(p.isIncomeTaxPayer) ? ["isIncomeTaxPayer" as const] : []), ...(!has(p.isGovtEmployee) ? ["isGovtEmployee" as const] : [])] });
      return evaluation("eligible", "₹6,000/yr (3×₹2,000)", "owns cultivable land, not in any exclusion category", "Landholding farmer with no exclusions — eligible for ₹6,000/yr in three DBT installments.", { annualValue: 6000 });
    },
  },
  {
    id: "pmfby",
    name: "PM Fasal Bima Yojana (crop insurance)",
    ministry: "Agriculture & Farmers Welfare",
    portability: "central-portable",
    sourceUrl: "https://pmfby.gov.in",
    channel: "pmfby.gov.in / banks / CSC",
    documents: ["Aadhaar", "Land records or tenancy agreement", "Bank account", "Sowing declaration"],
    evaluate: (p) => {
      if (!has(p.ownsCultivableLand))
        return evaluation("need_info", "Crop cover; farmer premium ≤2% Kharif / ≤1.5% Rabi", "for farmers growing a notified crop", "Need to know if you farm.", { missingFields: ["ownsCultivableLand"] });
      if (!p.ownsCultivableLand && !norm(p.occupation).match(/farm|tenant|sharecrop|crop|cultivat|paddy|agri/))
        return evaluation("ineligible", "Crop cover; farmer premium ≤2% Kharif", "landowner, tenant or sharecropper growing a notified crop", "PMFBY is for farmers growing a notified crop; you are not recorded as farming.");
      return evaluation("eligible", "Crop cover; farmer premium ≤2% Kharif / ≤1.5% Rabi / ≤5% commercial", "grows crops (landowner/tenant/sharecropper), voluntary", "Farmer growing crops — can insure the notified crop at a capped premium (govt subsidises the rest).");
    },
  },

  // ---------------- GIG / INFORMAL URBAN WORKER ----------------
  {
    id: "e-shram",
    name: "e-Shram card",
    ministry: "Labour & Employment",
    portability: "central-portable",
    sourceUrl: "https://eshram.gov.in",
    channel: "eshram.gov.in / CSC",
    documents: ["Aadhaar", "Aadhaar-linked mobile", "Bank account"],
    evaluate: (p) => {
      if (!has(p.age) || !has(p.worksInUnorganisedSector))
        return evaluation("need_info", "Free UAN + ₹2,00,000 accidental insurance", "age 16–59 and works in the unorganised sector", "Need your age and whether you work in the unorganised/informal sector.", { missingFields: [...(!has(p.age) ? ["age" as const] : []), ...(!has(p.worksInUnorganisedSector) ? ["worksInUnorganisedSector" as const] : [])] });
      if (p.age < 16 || p.age > 59)
        return evaluation("ineligible", "₹2,00,000 accidental insurance", "age must be 16–59", `Age ${p.age} is outside the 16–59 range.`);
      if (!p.worksInUnorganisedSector)
        return evaluation("ineligible", "₹2,00,000 accidental insurance", "unorganised-sector workers only", "e-Shram is for unorganised-sector workers.");
      if (p.isEPFOmember || p.isESICmember)
        return evaluation("ineligible", "₹2,00,000 accidental insurance", "must not be an EPFO/ESIC member", "EPFO/ESIC members are covered elsewhere and are not eligible for e-Shram.");
      if (p.isIncomeTaxPayer)
        return evaluation("ineligible", "₹2,00,000 accidental insurance", "must not be an income-tax payer", "Income-tax payers are not eligible for e-Shram.");
      if (!has(p.isEPFOmember) || !has(p.isESICmember) || !has(p.isIncomeTaxPayer))
        return evaluation("need_info", "₹2,00,000 accidental insurance", "must not be an EPFO/ESIC member or income-tax payer", "Need to know if you're an EPFO/ESIC member or an income-tax payer — either disqualifies you from e-Shram.", { missingFields: [...(!has(p.isEPFOmember) ? ["isEPFOmember" as const] : []), ...(!has(p.isESICmember) ? ["isESICmember" as const] : []), ...(!has(p.isIncomeTaxPayer) ? ["isIncomeTaxPayer" as const] : [])] });
      return evaluation("eligible", "Free UAN + ₹2,00,000 accidental insurance (PMSBY) + gateway to 14 schemes", "unorganised worker 16–59, not EPFO/ESIC, not IT payer — CENTRAL, portable across states", "Unorganised worker — eligible for a lifetime-portable e-Shram UAN and ₹2,00,000 accidental cover. This works regardless of which state you work in.", { oneTimeValue: 200000 });
    },
  },
  {
    id: "pm-sym",
    name: "PM Shram Yogi Maandhan (pension)",
    ministry: "Labour & Employment",
    portability: "central-portable",
    sourceUrl: "https://maandhan.in",
    channel: "maandhan.in / CSC (LIC fund manager)",
    documents: ["Aadhaar", "Savings / Jan Dhan bank account"],
    evaluate: (p) => {
      if (!has(p.age) || !has(p.monthlyIncome) || !has(p.worksInUnorganisedSector))
        return evaluation("need_info", "₹3,000/month pension after 60 (govt matches 1:1)", "age 18–40, monthly income ≤ ₹15,000, unorganised sector", "Need your age, monthly income and unorganised-sector status.", { missingFields: [...(!has(p.age) ? ["age" as const] : []), ...(!has(p.monthlyIncome) ? ["monthlyIncome" as const] : []), ...(!has(p.worksInUnorganisedSector) ? ["worksInUnorganisedSector" as const] : [])] });
      if (p.age < 18 || p.age > 40)
        return evaluation("ineligible", "₹3,000/month pension after 60", "entry age must be 18–40", `Entry age is 18–40; you are ${p.age}.`);
      if (p.monthlyIncome > 15000)
        return evaluation("ineligible", "₹3,000/month pension after 60", "monthly income must be ≤ ₹15,000", `Monthly income ₹${p.monthlyIncome} exceeds the ₹15,000 ceiling.`);
      if (!p.worksInUnorganisedSector)
        return evaluation("ineligible", "₹3,000/month pension after 60", "unorganised-sector workers only", "PM-SYM is for unorganised-sector workers.");
      if (p.isEPFOmember || p.isESICmember || p.isNPSmember)
        return evaluation("ineligible", "₹3,000/month pension after 60", "must not be EPFO/ESIC/NPS member", "Members of EPFO/ESIC/NPS are not eligible.");
      if (p.isIncomeTaxPayer)
        return evaluation("ineligible", "₹3,000/month pension after 60", "must not be an income-tax payer", "Income-tax payers are not eligible.");
      if (!has(p.isEPFOmember) || !has(p.isESICmember) || !has(p.isNPSmember) || !has(p.isIncomeTaxPayer))
        return evaluation("need_info", "₹3,000/month pension after 60", "must not be EPFO/ESIC/NPS member or income-tax payer", "Need to know if you're an EPFO/ESIC/NPS member or an income-tax payer — any of these disqualifies you from PM-SYM.", { missingFields: [...(!has(p.isEPFOmember) ? ["isEPFOmember" as const] : []), ...(!has(p.isESICmember) ? ["isESICmember" as const] : []), ...(!has(p.isNPSmember) ? ["isNPSmember" as const] : []), ...(!has(p.isIncomeTaxPayer) ? ["isIncomeTaxPayer" as const] : [])] });
      return evaluation("eligible", "₹3,000/month pension after 60 (₹36,000/yr, govt matches your contribution 1:1)", "unorganised worker 18–40, income ≤₹15k, not EPFO/ESIC/NPS/IT — CENTRAL, portable", "Eligible for a guaranteed ₹3,000/month old-age pension; the government matches every rupee you pay in. Portable across states.", { annualValue: 36000 });
    },
  },
  {
    id: "pm-svanidhi",
    name: "PM SVANidhi (street-vendor micro-loan)",
    ministry: "Housing & Urban Affairs",
    portability: "central-portable",
    sourceUrl: "https://pmsvanidhi.mohua.gov.in",
    channel: "pmsvanidhi.mohua.gov.in / banks / ULB",
    documents: ["Aadhaar", "Certificate of Vending / ULB ID (or Letter of Recommendation)", "Bank account"],
    evaluate: (p) => {
      const vends = norm(p.occupation).includes("vend") || norm(p.occupation).includes("street") || norm(p.story).includes("vend");
      if (!vends)
        return evaluation("ineligible", "Collateral-free loan ₹15k → ₹25k → ₹50k, 7% interest subsidy", "street vendors only", "PM SVANidhi is only for street vendors.");
      if (!has(p.area))
        return evaluation("need_info", "Collateral-free loan ₹15k → ₹25k → ₹50k, 7% interest subsidy", "street vendor surveyed in an urban/peri-urban area", "Do you vend in a town/city (urban) area, or only in a village?", { missingFields: ["area"] });
      if (p.area !== "urban")
        return evaluation("ineligible", "Collateral-free loan ₹15k → ₹25k → ₹50k, 7% interest subsidy", "urban/peri-urban vendors surveyed by an Urban Local Body only", "PM SVANidhi covers street vendors surveyed in urban/peri-urban Urban Local Body areas; purely rural vending isn't covered.");
      // Certificate of Vending is an application document (a Letter of Recommendation covers un-surveyed vendors), not an eligibility gate.
      return evaluation("eligible", "Collateral-free loan up to ₹50,000 (₹15k→₹25k→₹50k), 7% interest subsidy + RuPay card", "street vendor in an urban/peri-urban area — CENTRAL, portable", "As a street vendor you're eligible for a collateral-free working-capital loan (first tranche ₹15,000) with a 7% interest subsidy. You apply with a Certificate of Vending or a Letter of Recommendation from the Urban Local Body.", { oneTimeValue: 15000 });
    },
  },

  // ---- STATE-BOUND: the interstate-migrant catch ----
  {
    id: "ka-gig-welfare",
    name: "Karnataka State Gig / Unorganised Workers Welfare Benefit",
    ministry: "Karnataka Dept. of Labour (STATE scheme)",
    portability: "state-bound",
    sourceUrl: "https://labour.karnataka.gov.in",
    channel: "Karnataka State Unorganised Workers' Social Security Board",
    documents: ["Karnataka residence/domicile proof", "State welfare-board registration", "Aadhaar"],
    evaluate: (p) => {
      const worksInKA = norm(p.workState) === "karnataka";
      if (!worksInKA)
        return evaluation("ineligible", "State welfare-board benefits (accident, education, pension top-up)", "state-bound: requires working in Karnataka", "This is a Karnataka state benefit; you do not work in Karnataka.");
      // Works in KA — but state benefits require state-board registration, which requires KA domicile documents.
      if (p.registeredOnStateWelfareBoard)
        return evaluation("eligible", "Karnataka welfare-board benefits", "registered on the Karnataka state welfare board", "You are registered on the Karnataka welfare board — eligible for its benefits.");
      const migrant = has(p.domicileState) && norm(p.domicileState) !== "karnataka";
      return evaluation(
        "ineligible",
        "State welfare-board benefits",
        "state-bound: requires Karnataka welfare-board registration, which needs Karnataka domicile proof",
        migrant
          ? `You work in Karnataka but are domiciled in ${p.domicileState}. State welfare-board benefits do NOT port across states — they require Karnataka domicile proof to register. Claim the CENTRAL portable schemes (e-Shram, PM-SYM) instead — those follow you anywhere.`
          : "Requires registration on the Karnataka welfare board (needs Karnataka domicile proof)."
      );
    },
  },

  // ---------------- WOMAN / MOTHER ----------------
  {
    id: "ssy",
    name: "Sukanya Samriddhi Yojana",
    ministry: "Finance (small savings)",
    portability: "central-portable",
    sourceUrl: "https://www.indiapost.gov.in",
    channel: "Any Post Office or authorised bank branch",
    documents: ["Girl child's birth certificate", "Guardian ID & address proof", "Initial deposit"],
    evaluate: (p) => {
      if (!has(p.girlChildUnder10))
        return evaluation("need_info", "8.2% p.a. tax-free savings for a girl child", "requires a girl child under 10", "Do you have a girl child under age 10?", { missingFields: ["girlChildUnder10"] });
      if (!p.girlChildUnder10)
        return evaluation("ineligible", "8.2% p.a. tax-free savings", "girl child under 10 required", "SSY needs a girl child under age 10 in the family.");
      return evaluation("eligible", "8.2% p.a. tax-free savings account (up to ₹1,50,000/yr) for the girl child", "has a girl child under 10", "You can open an 8.2% tax-free Sukanya Samriddhi account for your girl child (up to ₹1,50,000/yr, matures at 21).");
    },
  },
  {
    id: "pmuy",
    name: "PM Ujjwala Yojana 2.0 (LPG)",
    ministry: "Petroleum & Natural Gas",
    portability: "central-portable",
    sourceUrl: "https://pmuy.gov.in",
    channel: "pmuy.gov.in / LPG distributor",
    documents: ["Aadhaar", "Ration/BPL card (self-declaration accepted)", "Bank passbook", "Photos"],
    evaluate: (p) => {
      if (!has(p.gender))
        return evaluation("need_info", "Deposit-free LPG (up to ₹1,600) + ₹300/cylinder subsidy", "for adult women in poor households", "Ujjwala is for adult women — need to confirm.", { missingFields: ["gender"] });
      if (p.gender !== "female")
        return evaluation("ineligible", "Deposit-free LPG + ₹300/cylinder subsidy", "adult women only", "Ujjwala connections are issued to adult women of the household.");
      if (!has(p.age))
        return evaluation("need_info", "Deposit-free LPG (up to ₹1,600) + ₹300/cylinder subsidy", "adult (18+) woman in a poor household", "How old are you? Ujjwala is for adult women (18+).", { missingFields: ["age"] });
      if (p.age < 18)
        return evaluation("ineligible", "Deposit-free LPG", "must be 18+", "Applicant must be 18 or older.");
      const poor = p.belowPovertyLine || p.caste === "SC" || p.caste === "ST";
      if (!poor)
        return evaluation("need_info", "Deposit-free LPG (up to ₹1,600) + ₹300/cylinder subsidy", "poor household (BPL/SC/ST/PMAY/SECC/14-point)", "Ujjwala needs the household to be in a poor category (BPL, SC/ST, PMAY, SECC, etc.). Which applies?", { oneTimeValue: 1600, missingFields: ["belowPovertyLine"] });
      if (!has(p.hasExistingLpgConnection))
        return evaluation("need_info", "Deposit-free LPG (up to ₹1,600) + ₹300/cylinder subsidy", "household must have no existing LPG connection", "Does your household already have an LPG connection? Ujjwala is only for households with none.", { oneTimeValue: 1600, missingFields: ["hasExistingLpgConnection"] });
      if (p.hasExistingLpgConnection)
        return evaluation("ineligible", "Deposit-free LPG + ₹300/cylinder subsidy", "must have no existing LPG connection", "Your household already has an LPG connection — Ujjwala issues new deposit-free connections only.");
      return evaluation("eligible", "Deposit-free LPG connection (up to ₹1,600) + ₹300/cylinder subsidy (~9 refills/yr)", "adult woman in a poor household with no existing LPG connection", "Eligible for a free LPG connection and the ₹300/cylinder refill subsidy.", { oneTimeValue: 1600, annualValue: 2700 });
    },
  },
  {
    id: "pmmvy",
    name: "PM Matru Vandana Yojana",
    ministry: "Women & Child Development",
    portability: "central-portable",
    sourceUrl: "https://pmmvy.wcd.gov.in",
    channel: "pmmvy.wcd.gov.in / Anganwadi / ASHA",
    documents: ["Aadhaar", "Mother-Child Protection card", "Bank account", "ANC & immunisation proof"],
    evaluate: (p) => {
      if (has(p.gender) && p.gender !== "female")
        return evaluation("ineligible", "Maternity cash ₹5,000 (1st child) / ₹6,000 (2nd, if girl)", "pregnant/lactating mothers only", "PMMVY is a maternity benefit for mothers.");
      if (!has(p.isPregnantOrLactating))
        return evaluation("need_info", "Maternity cash ₹5,000 (1st child) / ₹6,000 (2nd, if girl)", "pregnant or lactating mother", "Are you pregnant or a recent mother?", { missingFields: ["isPregnantOrLactating"] });
      if (!p.isPregnantOrLactating)
        return evaluation("ineligible", "Maternity cash ₹5,000 / ₹6,000", "pregnant or lactating mother required", "PMMVY applies to pregnant or lactating mothers.");
      if (!has(p.liveBirthCount) || !has(p.isGovtEmployee))
        return evaluation("need_info", "Maternity cash ₹5,000 (1st child) / ₹6,000 (2nd, if girl)", "first two living children; not a govt/PSU employee (already on paid maternity leave)", "How many living children do you have, counting this one — and are you a government or PSU employee?", { missingFields: [...(!has(p.liveBirthCount) ? ["liveBirthCount" as const] : []), ...(!has(p.isGovtEmployee) ? ["isGovtEmployee" as const] : [])] });
      if (p.isGovtEmployee)
        return evaluation("ineligible", "Maternity cash ₹5,000 / ₹6,000", "govt/PSU employees already get paid maternity leave", "Regular government and PSU employees already receive paid maternity leave and are not eligible for PMMVY.");
      if (p.liveBirthCount > 2)
        return evaluation("ineligible", "Maternity cash ₹5,000 / ₹6,000", "covers only the first two living children", "PMMVY covers only a mother's first two living children; you have more than two.");
      // ponytail: 2nd child's ₹6,000 rate requires the child to be a girl, which we don't model — we
      // always quote the safe ₹5,000 first-child rate. Add a "secondChildIsGirl" field to quote ₹6,000 confidently.
      return evaluation("eligible", "Maternity cash ₹5,000 (1st child) or ₹6,000 (2nd child, if a girl)", "pregnant/lactating mother, first two living children, not a govt employee", "Eligible for maternity cash support of at least ₹5,000; confirm with the Anganwadi/ASHA worker whether the ₹6,000 second-child rate applies.", { oneTimeValue: 5000 });
    },
  },

  {
    id: "jsy",
    name: "Janani Suraksha Yojana (institutional delivery)",
    ministry: "Health & Family Welfare (NHM)",
    portability: "state-bound", // amount + universality depend on the mother's state
    sourceUrl: "https://nhm.gov.in/index1.php?lang=1&level=3&lid=309&sublinkid=841",
    channel: "Government health facility / ASHA worker",
    documents: ["JSY / MCP card", "Aadhaar", "Bank account", "Delivery record", "BPL or SC/ST certificate (High-Performing States)"],
    evaluate: (p) => {
      if (has(p.gender) && p.gender !== "female")
        return evaluation("ineligible", "₹1,000–₹1,400 institutional-delivery cash", "for mothers delivering in a govt/accredited facility", "JSY is a maternity incentive for mothers.");
      if (!has(p.isPregnantOrLactating))
        return evaluation("need_info", "₹1,000–₹1,400 institutional-delivery cash", "mother delivering in a govt/accredited facility", "Are you pregnant or a recent mother planning a facility delivery?", { missingFields: ["isPregnantOrLactating"] });
      if (!p.isPregnantOrLactating)
        return evaluation("ineligible", "₹1,000–₹1,400 institutional-delivery cash", "pregnant or recently delivered mother required", "JSY applies around the time of an institutional delivery.");
      if (!has(p.institutionalDelivery))
        return evaluation("need_info", "₹1,000–₹1,400 institutional-delivery cash", "paid only for delivery at a govt/accredited health facility", "Will you deliver (or did you deliver) at a government or accredited health facility, or at home?", { missingFields: ["institutionalDelivery"] });
      if (!p.institutionalDelivery)
        return evaluation("ineligible", "Institutional-delivery cash", "requires delivery at a govt/accredited health facility", "JSY pays only for delivery at a government or accredited private health facility, not a home delivery.");
      if (!has(p.domicileState))
        return evaluation("need_info", "₹1,000–₹1,400 institutional-delivery cash", "amount + universality depend on your state", "Which state are you in? In Low-Performing States every mother qualifies; elsewhere it's BPL / SC-ST only.", { missingFields: ["domicileState"] });
      const state = norm(p.domicileState);
      const isLPS = LOW_PERFORMING_STATES.has(state);
      const amount = norm(p.area) === "urban" ? 1000 : 1400;
      if (isLPS)
        return evaluation("eligible", `₹${amount} on institutional delivery (${p.area === "urban" ? "urban" : "rural"}, Low-Performing State)`, "Low-Performing State: all mothers eligible for a facility delivery", `In ${p.domicileState} (a Low-Performing State) every mother qualifies for the ₹${amount} institutional-delivery incentive.`, { oneTimeValue: amount });
      if (p.belowPovertyLine || p.caste === "SC" || p.caste === "ST")
        return evaluation("eligible", "₹1,000–₹1,400 on institutional delivery (state amount varies)", "High-Performing State: BPL or SC/ST mothers eligible", "In a High-Performing State, BPL and SC/ST mothers qualify for the institutional-delivery incentive.", { oneTimeValue: amount });
      return evaluation("ineligible", "Institutional-delivery cash", "High-Performing State: only BPL or SC/ST mothers eligible", "In a High-Performing State, JSY cash is limited to BPL or SC/ST mothers.");
    },
  },

  // ---------------- STUDENT ----------------
  {
    id: "pms-sc",
    name: "Post-Matric Scholarship (SC)",
    ministry: "Social Justice & Empowerment",
    portability: "state-bound", // requires state domicile
    sourceUrl: "https://scholarships.gov.in",
    channel: "National Scholarship Portal + state portal",
    documents: ["SC caste certificate", "Income certificate", "Last marksheet", "Aadhaar-linked bank account", "Institution certificate"],
    evaluate: (p) => {
      if (!has(p.caste))
        return evaluation("need_info", "Full fee reimbursement + ₹230–₹1,200/mo maintenance", "for SC students (OBC/ST/EBC/minority have parallel schemes)", "Which social category do you belong to? SC students have this scholarship; OBC/ST/EBC/minority have parallel ones.", { missingFields: ["caste"] });
      if (p.caste !== "SC")
        return evaluation("ineligible", "Full fee reimbursement + ₹230–₹1,200/mo maintenance", "SC students only (analogous OBC/ST/EBC/minority variants exist)", "This specific scholarship is for SC students. OBC/ST/EBC/minority students have parallel schemes with different income caps.");
      if (!has(p.annualHouseholdIncome))
        return evaluation("need_info", "Full fee reimbursement + maintenance", "family income ≤ ₹2,50,000/yr (2025-26)", "Need family annual income.", { missingFields: ["annualHouseholdIncome"] });
      if (p.annualHouseholdIncome > 250000)
        return evaluation("ineligible", "Full fee reimbursement + maintenance", "family income must be ≤ ₹2,50,000/yr", `Family income ₹${p.annualHouseholdIncome} exceeds the ₹2,50,000 cap (2025-26).`);
      const isStudent = norm(p.occupation).match(/student|study|college|school/) || norm(p.story).match(/student|studying|college|class \d|scholarship/);
      if (!isStudent)
        return evaluation("need_info", "Full fee reimbursement + ₹230–₹1,200/mo maintenance", "for SC students in post-matric (class 11+) courses", "You meet the SC + income criteria — this applies if you (or a family member) are studying in class 11 or above. Is anyone a post-matric student?");
      return evaluation("eligible", "Full course-fee reimbursement + ₹230–₹1,200/mo maintenance", "SC student, family income ≤ ₹2.5L, domicile of state", "Eligible for full fee reimbursement plus a monthly maintenance allowance. Apply in your domicile state.");
    },
  },

  // ---------------- SENIOR ----------------
  {
    id: "ignoaps",
    name: "Indira Gandhi National Old Age Pension (NSAP)",
    ministry: "Rural Development",
    portability: "central-portable",
    sourceUrl: "https://nsap.nic.in",
    channel: "nsap.nic.in / Gram Panchayat / municipal office",
    documents: ["Aadhaar", "Age proof", "BPL card / income certificate", "Bank account"],
    evaluate: (p) => {
      if (!has(p.age))
        return evaluation("need_info", "₹200/mo (60–79), ₹500/mo (80+) + state top-up", "age ≥ 60 and below poverty line", "Need your age.", { missingFields: ["age"] });
      if (p.age < 60)
        return evaluation("ineligible", "₹200/mo (60–79), ₹500/mo (80+)", "age must be ≥ 60", `Old-age pension starts at 60; you are ${p.age}.`);
      if (!p.belowPovertyLine)
        return evaluation("need_info", "₹200/mo (60–79), ₹500/mo (80+) + state top-up", "below poverty line required", "IGNOAPS needs a below-poverty-line household. Is yours?", { missingFields: ["belowPovertyLine"] });
      const monthly = p.age >= 80 ? 500 : 200;
      return evaluation("eligible", `₹${monthly}/mo central + state top-up (varies)`, "age ≥ 60, below poverty line", `Eligible for the ₹${monthly}/month central old-age pension plus your state's top-up.`, { annualValue: monthly * 12 });
    },
  },
  {
    id: "vay-vandana",
    name: "Ayushman Vay Vandana (PM-JAY 70+)",
    ministry: "Health & Family Welfare (NHA)",
    portability: "central-portable",
    sourceUrl: "https://beneficiary.nha.gov.in",
    channel: "beneficiary.nha.gov.in → 70+ Enrolment / Ayushman app / CSC",
    documents: ["Aadhaar"],
    evaluate: (p) => {
      if (!has(p.age))
        return evaluation("need_info", "₹5,00,000/yr cashless health cover", "age ≥ 70 (universal, no income test)", "Need your age.", { missingFields: ["age"] });
      if (p.age < 70)
        return evaluation("ineligible", "₹5,00,000/yr cashless health cover", "age must be ≥ 70", `Vay Vandana covers seniors 70+; you are ${p.age}.`);
      return evaluation("eligible", "₹5,00,000/yr cashless hospital cover", "age ≥ 70 — universal, no income test", "Every Indian aged 70+ qualifies regardless of income — eligible for ₹5,00,000/yr cashless cover with no waiting period.", { annualValue: 500000 });
    },
  },

  // ---------------- MSME / MICRO-ENTREPRENEUR ----------------
  {
    id: "mudra",
    name: "PM Mudra Loan (PMMY)",
    ministry: "Finance / MSME",
    portability: "central-portable",
    sourceUrl: "https://www.mudra.org.in",
    channel: "Any bank / RRB / SFB / MFI / NBFC / udyamimitra.in",
    documents: ["Aadhaar & PAN", "Business proof / quotations", "Bank statements", "Udyam registration (recommended)"],
    evaluate: (p) => {
      const enterprise = norm(p.occupation).match(/shop|business|enterprise|trade|manufactur|servic|entrepreneur|vend|tailor|kirana/);
      if (!enterprise)
        return evaluation("need_info", "Collateral-free loan up to ₹20,00,000 (Shishu/Kishore/Tarun/Tarun+)", "runs or plans a non-farm micro-enterprise", "Mudra is for non-farm micro/small enterprises. Do you run or plan a small business?", { oneTimeValue: 50000, missingFields: [] });
      return evaluation("eligible", "Collateral-free loan: Shishu ≤₹50k / Kishore ≤₹5L / Tarun ≤₹10L / Tarun+ ≤₹20L", "non-farm, non-corporate micro/small enterprise", "You run a micro-enterprise — eligible for a collateral-free Mudra loan (start with Shishu up to ₹50,000).", { oneTimeValue: 50000 });
    },
  },
  {
    id: "pmay",
    name: "PM Awas Yojana (housing)",
    ministry: "Rural Development / Housing & Urban Affairs",
    portability: "central-portable",
    sourceUrl: "https://pmay-urban.gov.in",
    channel: "pmayg.nic.in (rural) / pmay-urban.gov.in (urban) / ULB / CSC",
    documents: ["Aadhaar (all members)", "Income certificate (urban)", "Bank account", "Land/plot documents (for BLC)"],
    evaluate: (p) => {
      if (!has(p.ownsPuccaHouse))
        return evaluation("need_info", "PMAY-G ₹1.2–1.3L build grant / PMAY-U up to ₹1.8–2.5L", "household owns no pucca house", "Does your household already own a pucca (permanent) house?", { missingFields: ["ownsPuccaHouse"] });
      if (p.ownsPuccaHouse)
        return evaluation("ineligible", "Housing assistance", "must not already own a pucca house", "PMAY is for households that do not already own a pucca house.");
      if (norm(p.area) === "urban") {
        if (has(p.annualHouseholdIncome) && p.annualHouseholdIncome > 900000)
          return evaluation("ineligible", "PMAY-U interest subsidy / BLC grant", "income within EWS/LIG/MIG bands (≤ ₹9L)", "Household income exceeds the PMAY-U MIG ceiling.");
        return evaluation("eligible", "PMAY-U 2.0: interest subsidy up to ₹1.8L or BLC grant up to ₹2.5L (EWS)", "urban, owns no pucca house, within income bands", "No pucca house and within the income bands — eligible for PMAY-U 2.0 housing assistance (interest subsidy up to ₹1.8L; EWS construction grant up to ₹2.5L).", { oneTimeValue: 180000 });
      }
      if (!has(p.isInAwaasPlusList))
        return evaluation("need_info", "PMAY-G ₹1.2–1.3L build grant", "rural, owns no pucca house, and on the Awaas+/SECC list", "Is your household on the Awaas+ (SECC) list for rural housing?", { missingFields: ["isInAwaasPlusList"] });
      if (!p.isInAwaasPlusList)
        return evaluation("ineligible", "PMAY-G build grant", "requires being on the Awaas+/SECC list", "PMAY-G rural housing assistance is limited to households on the Awaas+ (SECC) list.");
      return evaluation("eligible", "PMAY-G: ₹1,20,000 (plain) / ₹1,30,000 (hilly) build grant", "rural, owns no pucca house, on the Awaas+/SECC list", "Eligible for the PMAY-G construction grant (₹1.2–1.3L) — verified against the Awaas+ list.", { oneTimeValue: 120000 });
    },
  },
];

export const SCHEME_COUNT = SCHEMES.length;
export const schemeById = (id: string) => SCHEMES.find((s) => s.id === id);
