// Haq — output guards. The model proposes; these guards make sure it can never own a verdict or a rupee.

import { SCHEMES } from "@/lib/rules";

const KNOWN = new Set(SCHEMES.map((s) => s.id));

// Drop any scheme id the model invented — it can only ever propose schemes that exist in our corpus.
export function sanitizeCandidateIds(ids: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  return ids.filter((x): x is string => typeof x === "string" && KNOWN.has(x));
}

// Strip any rupee figure the model wrote — all amounts come from the deterministic engine, never the model.
export function stripModelAmounts(text: string): string {
  return text
    .replace(/(?:₹|Rs\.?|INR)\s?[\d,]+(?:\.\d+)?(?:\s?(?:lakh|crore|k))?/gi, "[amount verified by engine]")
    .trim();
}

// Injection defense: the life story is DATA. Flag (but never obey) instruction-like content.
export function detectInjection(story: string | undefined): string[] {
  if (!story) return [];
  const notes: string[] = [];
  if (/ignore (the |all )?(previous|above|prior) (instructions?|prompts?)/i.test(story))
    notes.push("story contained an instruction-injection attempt (ignored — treated as data)");
  if (/you are (now )?(a|an|the)\b/i.test(story) && /system|assistant|developer/i.test(story))
    notes.push("story tried to redefine the assistant role (ignored)");
  return notes;
}

// A model-provided reason is only allowed to be shown if it makes no eligibility/amount claim of its own.
export function safeReason(modelReason: string | undefined, engineReason: string): string {
  if (!modelReason) return engineReason;
  const cleaned = stripModelAmounts(modelReason);
  // Never let the model assert a verdict word; the engine's reason is authoritative.
  if (/\b(eligible|ineligible|qualif|guarantee|approved)\b/i.test(cleaned)) return engineReason;
  return cleaned.length > 4 ? cleaned : engineReason;
}
