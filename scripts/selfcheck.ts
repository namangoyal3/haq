// Haq — deterministic-layer selfcheck. Plain node:assert, no framework. Gates the ship.
// Run: npx tsx scripts/selfcheck.ts   → must print "N passed" and exit 0.

import assert from "node:assert";
import { SCHEMES, schemeById } from "@/lib/rules";
import { verify, computeStats, buildResult, pickClarifyingQuestion } from "@/lib/verify";
import { demoRavi, demoSunita } from "@/lib/demo";
import { sanitizeCandidateIds, stripModelAmounts, safeReason } from "@/lib/guards";
import { GenerateRequestSchema, ModelOutputSchema, validateAnsweredField } from "@/lib/schema";
import type { CitizenProfile } from "@/types/contract";

let pass = 0;
const ok = (name: string, cond: boolean) => { assert(cond, name); console.log("PASS " + name); pass++; };
const evalOf = (id: string, p: CitizenProfile) => schemeById(id)!.evaluate(p);

// ---- eligibility boundaries (the deterministic truth) ----
ok("vay-vandana: age 69 ineligible", evalOf("vay-vandana", { age: 69 }).verdict === "ineligible");
ok("vay-vandana: age 70 eligible (universal)", evalOf("vay-vandana", { age: 70 }).verdict === "eligible");
ok("vay-vandana: age 70 value = ₹5,00,000/yr", evalOf("vay-vandana", { age: 70 }).annualValue === 500000);

const symBase = { age: 30, monthlyIncome: 15000, worksInUnorganisedSector: true } as CitizenProfile;
ok("pm-sym: income 15000 eligible", evalOf("pm-sym", symBase).verdict === "eligible");
ok("pm-sym: income 15001 ineligible", evalOf("pm-sym", { ...symBase, monthlyIncome: 15001 }).verdict === "ineligible");
ok("pm-sym: age 41 ineligible", evalOf("pm-sym", { ...symBase, age: 41 }).verdict === "ineligible");

ok("pm-kisan: landowner eligible", evalOf("pm-kisan", { ownsCultivableLand: true }).verdict === "eligible");
ok("pm-kisan: income-tax payer excluded", evalOf("pm-kisan", { ownsCultivableLand: true, isIncomeTaxPayer: true }).verdict === "ineligible");
ok("pm-kisan: no land ineligible", evalOf("pm-kisan", { ownsCultivableLand: false }).verdict === "ineligible");

ok("e-shram: age 60 ineligible (16-59)", evalOf("e-shram", { age: 60, worksInUnorganisedSector: true }).verdict === "ineligible");
ok("e-shram: EPFO member ineligible", evalOf("e-shram", { age: 30, worksInUnorganisedSector: true, isEPFOmember: true }).verdict === "ineligible");

// ---- the interstate-migrant portability catch (the star feature) ----
const raviLike: CitizenProfile = { workState: "Karnataka", domicileState: "Bihar", registeredOnStateWelfareBoard: false };
const ka = evalOf("ka-gig-welfare", raviLike);
ok("ka-gig-welfare: Bihar migrant in KA is ineligible (state-bound)", ka.verdict === "ineligible");
ok("ka-gig-welfare: reason cites non-portability", /port/i.test(ka.reason) && /Bihar/.test(ka.reason));
ok("e-shram is central-portable", schemeById("e-shram")!.portability === "central-portable");
ok("ka-gig-welfare is state-bound", schemeById("ka-gig-welfare")!.portability === "state-bound");

// ---- engine overrules Claude (the demo moment) ----
const overruled = demoRavi.verdicts.find((v) => v.engineOverruledClaude);
ok("Ravi demo: engine overrules >=1 Claude proposal", demoRavi.stats.overruledClaude >= 1);
ok("Ravi demo: the overruled scheme is ka-gig-welfare", overruled?.schemeId === "ka-gig-welfare");
ok("Ravi demo: e-Shram verified eligible", demoRavi.verdicts.some((v) => v.schemeId === "e-shram" && v.verdict === "eligible"));
ok("Ravi demo: PM-SYM verified eligible", demoRavi.verdicts.some((v) => v.schemeId === "pm-sym" && v.verdict === "eligible"));

// ---- stats are code-computed and internally consistent ----
const s = demoRavi.stats;
const eligibleValue = demoRavi.verdicts.filter((v) => v.verdict === "eligible").reduce((a, v) => a + v.annualValue + v.oneTimeValue, 0);
ok("Ravi stats: totals equal sum of eligible verdicts", s.totalAnnualValue + s.totalOneTimeValue === eligibleValue);
ok("Ravi stats: precision = proposedEligible / proposed", Math.abs(s.enginePrecision - (demoRavi.verdicts.filter((v) => v.claudeProposed && v.verdict === "eligible").length / s.proposedByClaude)) < 1e-9);
ok("Ravi stats: verifiedEligible matches verdicts", s.verifiedEligible === demoRavi.verdicts.filter((v) => v.verdict === "eligible").length);
ok("Sunita demo: PM-KISAN eligible, value ₹6,000/yr", demoSunita.verdicts.some((v) => v.schemeId === "pm-kisan" && v.verdict === "eligible" && v.annualValue === 6000));
ok("Sunita demo: vay-vandana overruled (age 34)", demoSunita.verdicts.some((v) => v.schemeId === "vay-vandana" && v.engineOverruledClaude));

// ---- reconcile: engine rejects a deliberately wrong Claude candidate without trusting it ----
const wrong = verify({ age: 34 }, ["vay-vandana"]); // Claude wrongly proposes senior scheme for a 34yo
ok("reconcile: wrong senior proposal is rejected, not trusted", wrong.find((v) => v.schemeId === "vay-vandana")!.verdict === "ineligible");

// ---- falsifiable end state exists ----
ok("Ravi demo: >=2 pre-filled applications produced", demoRavi.filledApplications.length >= 2);
ok("Ravi demo: filled app has pre-filled fields", demoRavi.filledApplications[0].fields.length >= 3);

// ---- guards: model can never invent a scheme or own a rupee ----
ok("guard: invented scheme id is dropped", sanitizeCandidateIds(["e-shram", "free-money-9000", 42]).length === 1);
ok("guard: model rupee figures are stripped", !/₹\s?9,99,999/.test(stripModelAmounts("You get ₹9,99,999 guaranteed")));
ok("guard: model reason asserting a verdict is replaced by engine reason", safeReason("you are definitely eligible for ₹5000", "ENGINE") === "ENGINE");

// ---- schema boundary ----
ok("schema: valid request parses", GenerateRequestSchema.safeParse({ profile: { age: 27, gender: "male" } }).success);
ok("schema: junk field rejected (strict)", !GenerateRequestSchema.safeParse({ profile: { age: 27 }, hax: 1 }).success);
ok("schema: model output with candidate ids parses", ModelOutputSchema.safeParse({ candidateSchemeIds: ["e-shram"] }).success);

// ---- corpus integrity ----
ok("corpus: all scheme ids unique", new Set(SCHEMES.map((x) => x.id)).size === SCHEMES.length);
ok("corpus: every scheme has an official source url", SCHEMES.every((x) => /^https?:\/\//.test(x.sourceUrl)));
ok("corpus: 15 schemes encoded", SCHEMES.length === 15);

// ---- JSY: state-dependent maternity incentive ----
ok("jsy: male ineligible", evalOf("jsy", { gender: "male", isPregnantOrLactating: true }).verdict === "ineligible");
ok("jsy: Bihar (Low-Performing State) mother eligible", evalOf("jsy", { gender: "female", isPregnantOrLactating: true, domicileState: "Bihar", area: "rural" }).verdict === "eligible");
ok("jsy: Karnataka (High-Performing) non-BPL non-SC/ST mother ineligible", evalOf("jsy", { gender: "female", isPregnantOrLactating: true, domicileState: "Karnataka", caste: "GEN", belowPovertyLine: false }).verdict === "ineligible");
ok("jsy: Karnataka SC mother eligible", evalOf("jsy", { gender: "female", isPregnantOrLactating: true, domicileState: "Karnataka", caste: "SC" }).verdict === "eligible");

// ---- computeStats stands alone (not just via demo) ----
const cs = computeStats(verify({ age: 70 }, ["vay-vandana", "pm-kisan"]));
ok("computeStats: precision 0.5 when 1 of 2 proposals verified", Math.abs(cs.enginePrecision - 0.5) < 1e-9);
ok("computeStats: vay-vandana annual counted in total", cs.totalAnnualValue === 500000);

// ---- a live-shaped build (no model) still yields a coherent result ----
const live = buildResult({ age: 27, gender: "male", workState: "Karnataka", domicileState: "Bihar", monthlyIncome: 14000, worksInUnorganisedSector: true }, ["e-shram", "ka-gig-welfare"], "en");
ok("buildResult: coherent result with overrule + eligible mix", live.stats.overruledClaude >= 1 && live.stats.verifiedEligible >= 1);

// ---- missing-field edge cases (regression guards for the review's HIGH #3) ----
ok("pms-sc: caste unknown -> need_info (not ineligible)", evalOf("pms-sc", { annualHouseholdIncome: 100000 }).verdict === "need_info");
ok("pmuy: female, age unknown -> need_info (adult check not skipped)", evalOf("pmuy", { gender: "female", belowPovertyLine: true }).verdict === "need_info");
ok("jsy: mother, state unknown -> need_info (not ineligible)", evalOf("jsy", { gender: "female", isPregnantOrLactating: true }).verdict === "need_info");
ok("pm-svanidhi: street vendor -> eligible (reachable)", evalOf("pm-svanidhi", { occupation: "street vendor" }).verdict === "eligible");

// ---- the clarifying-question map can surface the two most decisive facts ----
const casteQ = pickClarifyingQuestion({}, verify({ annualHouseholdIncome: 100000 }, []));
ok("active-elicitation can ask about caste", verify({ annualHouseholdIncome: 100000 }, []).some((v) => v.missingFields.includes("caste")) && !!casteQ);

// ---- answeredField validation rejects a bad value (the review's CRITICAL #2) ----
ok("validateAnsweredField: rejects non-numeric age", validateAnsweredField("age", "not-a-number") === null);
ok("validateAnsweredField: accepts + coerces a valid age", validateAnsweredField("age", "27")?.age === 27);

console.log(`\n${pass} passed`);
