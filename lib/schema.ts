// Haq — zod schemas. The trust boundary: nothing reaches the engine unvalidated.

import { z } from "zod";

export const CitizenProfileSchema = z
  .object({
    name: z.string().max(120).optional(),
    age: z.coerce.number().int().min(0).max(120).optional(),
    gender: z.enum(["female", "male", "other"]).optional(),
    domicileState: z.string().max(60).optional(),
    workState: z.string().max(60).optional(),
    area: z.enum(["rural", "urban"]).optional(),
    caste: z.enum(["GEN", "OBC", "SC", "ST"]).optional(),
    annualHouseholdIncome: z.coerce.number().min(0).max(100000000).optional(),
    monthlyIncome: z.coerce.number().min(0).max(10000000).optional(),
    belowPovertyLine: z.boolean().optional(),
    occupation: z.string().max(200).optional(),
    worksInUnorganisedSector: z.boolean().optional(),
    ownsCultivableLand: z.boolean().optional(),
    ownsPuccaHouse: z.boolean().optional(),
    isIncomeTaxPayer: z.boolean().optional(),
    isEPFOmember: z.boolean().optional(),
    isESICmember: z.boolean().optional(),
    isNPSmember: z.boolean().optional(),
    isGovtEmployee: z.boolean().optional(),
    registeredOnStateWelfareBoard: z.boolean().optional(),
    liveBirthCount: z.coerce.number().int().min(0).max(20).optional(),
    isPregnantOrLactating: z.boolean().optional(),
    girlChildUnder10: z.boolean().optional(),
    hasAadhaar: z.boolean().optional(),
    isInAwaasPlusList: z.boolean().optional(),
    hasExistingLpgConnection: z.boolean().optional(),
    institutionalDelivery: z.boolean().optional(),
    story: z.string().max(4000).optional(),
  })
  .strict();

// The exact set of profile fields a clarifying answer is allowed to set — closes the answeredField hole.
export const PROFILE_KEYS = [
  "name", "age", "gender", "domicileState", "workState", "area", "caste",
  "annualHouseholdIncome", "monthlyIncome", "belowPovertyLine", "occupation",
  "worksInUnorganisedSector", "ownsCultivableLand", "ownsPuccaHouse", "isIncomeTaxPayer",
  "isEPFOmember", "isESICmember", "isNPSmember", "isGovtEmployee", "registeredOnStateWelfareBoard",
  "liveBirthCount", "isPregnantOrLactating", "girlChildUnder10", "hasAadhaar", "isInAwaasPlusList",
  "hasExistingLpgConnection", "institutionalDelivery", "story",
] as const;

export const GenerateRequestSchema = z
  .object({
    profile: CitizenProfileSchema,
    // field is constrained to a real profile key; value is re-validated through the profile schema before use.
    answeredField: z.object({ field: z.enum(PROFILE_KEYS), value: z.unknown() }).optional(),
    mode: z.enum(["live", "demo"]).optional(),
    demoPersona: z.enum(["ravi", "sunita"]).optional(),
    language: z.string().max(10).optional(),
  })
  .strict();

// Validate a single {field: value} answer against the profile schema; returns the typed patch or null.
export function validateAnsweredField(field: string, value: unknown): Record<string, unknown> | null {
  const parsed = CitizenProfileSchema.partial().safeParse({ [field]: value });
  return parsed.success ? (parsed.data as Record<string, unknown>) : null;
}

// What Claude is allowed to return — candidate hints + text only. Never verdicts or amounts.
export const ModelOutputSchema = z.object({
  profilePatch: CitizenProfileSchema.partial().optional(),
  candidateSchemeIds: z.array(z.string()).default([]),
  clarifyingQuestion: z
    .object({ field: z.string(), question: z.string(), why: z.string() })
    .nullish(),
  reasons: z.record(z.string(), z.string()).optional(), // schemeId -> plain-language rationale
});

export type ModelOutput = z.infer<typeof ModelOutputSchema>;
