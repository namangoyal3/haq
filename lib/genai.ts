// Haq — the generation chain. Claude proposes candidates; buildResult() verifies and owns every number.
// Graceful degradation: no key / any failure -> the deterministic demo, flagged so the UI can say so honestly.

import { buildResult } from "@/lib/verify";
import { demoFor } from "@/lib/demo";
import { ModelOutputSchema, PROFILE_KEYS, validateAnsweredField } from "@/lib/schema";
import { sanitizeCandidateIds, detectInjection } from "@/lib/guards";
import { buildSystemPrompt, buildUserPrompt, buildRepairPrompt } from "@/lib/prompt";
import type { CitizenProfile, ClarifyingQuestion, GenerateRequest, HaqResult, ResultSource } from "@/types/contract";

const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-5";
const PROFILE_KEY_SET = new Set<string>(PROFILE_KEYS);

export interface GenerateOutcome {
  result: HaqResult;
  source: ResultSource;
  notes: string[];
  fellBackFromLive: boolean; // true when live was requested but a demo/example was served instead
}

function extractJson(text: string): string {
  const s = text.replace(/```(?:json)?/gi, "").trim();
  const a = s.indexOf("{");
  const b = s.lastIndexOf("}");
  return a === -1 || b <= a ? s : s.slice(a, b + 1);
}

async function cloudComplete(system: string, user: string, apiKey: string): Promise<string> {
  const res = await fetch(ANTHROPIC_URL, {
    method: "POST",
    signal: AbortSignal.timeout(20000),
    headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 1500,
      temperature: 0.3,
      system,
      messages: [{ role: "user", content: user }],
    }),
  });
  if (!res.ok) {
    // Log detail server-side only; never surface an upstream body to the client.
    console.error(`anthropic ${res.status}: ${(await res.text()).slice(0, 500)}`);
    throw new Error(`model request failed (${res.status})`);
  }
  const data = (await res.json()) as { content?: { type: string; text?: string }[] };
  const text = data.content?.find((c) => c.type === "text")?.text;
  if (!text) throw new Error("empty model response");
  return text;
}

interface Proposal {
  patch: Partial<CitizenProfile>;
  candidateIds: string[];
  question?: ClarifyingQuestion;
}

function parseProposal(raw: string): Proposal {
  const obj = JSON.parse(extractJson(raw));
  const parsed = ModelOutputSchema.safeParse(obj);
  if (!parsed.success) throw new Error("schema: " + parsed.error.issues.slice(0, 4).map((i) => i.message).join("; "));
  const m = parsed.data;
  const q = m.clarifyingQuestion;
  // Only accept a clarifying question whose field is a real profile key.
  const question = q && PROFILE_KEY_SET.has(q.field)
    ? { field: q.field as keyof CitizenProfile, question: q.question, why: q.why }
    : undefined;
  return {
    patch: (m.profilePatch ?? {}) as Partial<CitizenProfile>,
    candidateIds: sanitizeCandidateIds(m.candidateSchemeIds),
    question,
  };
}

// User-provided facts are authoritative; the model patch only fills gaps.
function mergeProfile(base: CitizenProfile, patch: Partial<CitizenProfile>): CitizenProfile {
  return { ...patch, ...base };
}

function demoOutcome(req: GenerateRequest, fellBack: boolean, note: string): GenerateOutcome {
  return { result: demoFor(req.demoPersona ?? "ravi"), source: "demo", notes: [note], fellBackFromLive: fellBack };
}

export async function generate(req: GenerateRequest): Promise<GenerateOutcome> {
  // Intentional demo (a demo button) — not a fallback.
  if (req.mode === "demo") return demoOutcome(req, false, "example case");

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return demoOutcome(req, true, "live reasoning is not enabled here — showing an example case, not your details");

  const notes: string[] = [...detectInjection(req.profile?.story)];
  const system = buildSystemPrompt();
  const user = buildUserPrompt(req);
  let proposal: Proposal;
  try {
    const raw = await cloudComplete(system, user, apiKey);
    try {
      proposal = parseProposal(raw);
    } catch (err) {
      notes.push("model output needed repair");
      proposal = parseProposal(await cloudComplete(system, buildRepairPrompt(raw, String(err)), apiKey));
    }
  } catch (e) {
    return {
      ...demoOutcome(req, true, "couldn't reach the live model — showing an example case, not your details"),
      notes: [`live model unavailable (${e instanceof Error ? e.message : "error"})`],
    };
  }

  let profile = mergeProfile(req.profile ?? {}, proposal.patch);
  if (req.answeredField) {
    const patch = validateAnsweredField(req.answeredField.field, req.answeredField.value);
    if (patch) profile = { ...profile, ...patch };
  }

  const result = buildResult(profile, proposal.candidateIds, req.language ?? "en", proposal.question);
  return { result, source: "cloud", notes, fellBackFromLive: false };
}
