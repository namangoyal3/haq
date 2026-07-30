// Haq — the generation chain. Claude proposes candidates; buildResult() verifies and owns every number.
// Graceful degradation: no key / any failure -> the deterministic demo, so the app never hangs or errors out.

import { buildResult } from "@/lib/verify";
import { demoFor } from "@/lib/demo";
import { ModelOutputSchema } from "@/lib/schema";
import { sanitizeCandidateIds, detectInjection } from "@/lib/guards";
import { buildSystemPrompt, buildUserPrompt, buildRepairPrompt } from "@/lib/prompt";
import type { CitizenProfile, ClarifyingQuestion, GenerateRequest, HaqResult, ResultSource } from "@/types/contract";

const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-5";

function extractJson(text: string): string {
  const s = text.replace(/```(?:json)?/gi, "").trim();
  const a = s.indexOf("{");
  const b = s.lastIndexOf("}");
  return a === -1 || b <= a ? s : s.slice(a, b + 1);
}

async function cloudComplete(system: string, user: string): Promise<string> {
  const res = await fetch(ANTHROPIC_URL, {
    method: "POST",
    signal: AbortSignal.timeout(20000),
    headers: {
      "x-api-key": process.env.ANTHROPIC_API_KEY as string,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 1500,
      temperature: 0.3,
      system,
      messages: [{ role: "user", content: user }],
    }),
  });
  if (!res.ok) throw new Error(`anthropic ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = (await res.json()) as { content?: { type: string; text?: string }[] };
  const text = data.content?.find((c) => c.type === "text")?.text;
  if (!text) throw new Error("anthropic: empty response");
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
  return {
    patch: (m.profilePatch ?? {}) as Partial<CitizenProfile>,
    candidateIds: sanitizeCandidateIds(m.candidateSchemeIds),
    question: q ? { field: q.field as keyof CitizenProfile, question: q.question, why: q.why } : undefined,
  };
}

// User-provided facts are authoritative; the model patch only fills gaps.
function mergeProfile(base: CitizenProfile, patch: Partial<CitizenProfile>): CitizenProfile {
  const merged: CitizenProfile = { ...patch, ...base };
  return merged;
}

export async function generate(req: GenerateRequest): Promise<{ result: HaqResult; source: ResultSource; notes: string[] }> {
  const notes: string[] = [];
  const persona = req.demoPersona ?? "ravi";

  if (req.mode === "demo" || !process.env.ANTHROPIC_API_KEY) {
    notes.push(process.env.ANTHROPIC_API_KEY ? "demo mode" : "no ANTHROPIC_API_KEY — demo served");
    return { result: demoFor(persona), source: "demo", notes };
  }

  notes.push(...detectInjection(req.profile?.story));

  const system = buildSystemPrompt();
  const user = buildUserPrompt(req);
  let proposal: Proposal;
  try {
    const raw = await cloudComplete(system, user);
    try {
      proposal = parseProposal(raw);
    } catch (err) {
      notes.push(`model output invalid (${err instanceof Error ? err.message : err}); repairing`);
      proposal = parseProposal(await cloudComplete(system, buildRepairPrompt(raw, String(err))));
      notes.push("repaired");
    }
  } catch (e) {
    notes.push(`live model unavailable (${e instanceof Error ? e.message : e}) — demo served`);
    return { result: demoFor(persona), source: "demo", notes };
  }

  let profile = mergeProfile(req.profile ?? {}, proposal.patch);
  if (req.answeredField) profile = { ...profile, [req.answeredField.field]: req.answeredField.value } as CitizenProfile;

  const result = buildResult(profile, proposal.candidateIds, req.language ?? "en", proposal.question);
  return { result, source: "cloud", notes };
}
