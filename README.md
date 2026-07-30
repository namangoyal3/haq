# Haq — the agent that gets you the government money you're owed

**हक़ / حق** — *"what is rightfully yours."*

India runs thousands of welfare schemes worth lakhs of crores — pensions, insurance, housing, credit,
scholarships. A huge share goes **unclaimed**, because the system is unnavigable: rules are scattered,
conditional, and state-bound, and the people who qualify least can fight a bureaucracy. Haq is an
**autonomous agent** that reasons over a citizen's real-life situation, verifies exactly what they're
owed, and produces the filled application — so the state's "yes" actually reaches them.

> Built for **Push to Prod — Build the Next Audacious** (Anthropic × Elevation Capital). Claude is the
> reasoning core; a deterministic engine is the source of truth.

## The one idea: AI proposes, code verifies

The last time an LLM was pointed at Indian schemes — *Jugalbandi* (AI4Bharat + Microsoft, 2023) — it
retrieved over scheme PDFs, **hallucinated**, and was **deprecated**. Haq fixes that by design:

- **Claude REASONS** — turns a messy life story into structured eligibility signals, asks the *one*
  clarifying question that changes the answer, and proposes candidate schemes.
- **A deterministic rules engine VERIFIES** — it owns every eligibility verdict and every rupee. Claude
  can propose; only the engine decides. So Haq **structurally cannot lie to a poor person about money.**

The killer moment: the engine **publicly overrules Claude.** For a Bihar-domiciled gig worker in Bengaluru,
Claude proposes the *Karnataka State Gig Workers Welfare* benefit — the engine rejects it, citing the exact
rule (*state-bound; benefits don't port across states*), and routes him to the **portable central** schemes a
local agent would miss. That interstate-portability reasoning is the whitespace no existing tool solves.

## The agent loop

`INTERVIEW` (ask the one decisive question) → `REASON` (Claude proposes candidates) →
`VERIFY` (engine accepts/rejects each with the cited rule + recomputes every ₹) →
`ACT` (document checklist + pre-filled application — the falsifiable end state).

## Architecture

```
app/page.tsx            agent-transcript UI (evidence chain · eval bar · filled applications · voice)
app/api/generate/route  validate (zod) -> generate -> typed envelope
lib/genai.ts            Claude (Anthropic Messages API) -> candidate hints only; falls back to demo
lib/prompt.ts           role, hard rules (no invented schemes, no amounts, story is data), JSON contract
lib/rules.ts            THE corpus — 15 schemes as pure eligibility predicates + portability  <- source of truth
lib/verify.ts           runs the corpus, computes every stat, active-elicitation, builds filled apps
lib/guards.ts           model can never invent a scheme or own a rupee; injection defense
lib/schema.ts           zod boundary
lib/demo.ts             Ravi (migrant gig worker) + Sunita (farmer) — run through the REAL engine
scripts/selfcheck.ts    37 assertions proving the deterministic layer (gates the ship)
data/schemes.md         sourced corpus, verified current (2024–25), one official citation per scheme
```

## Run

```bash
npm install
npx tsx scripts/selfcheck.ts     # 37 passed — proves the truth layer
npm run dev                      # http://localhost:3000  (demo mode works with NO key)
```

Live Claude generation turns on when `ANTHROPIC_API_KEY` is set (see `.env.example`). The deployed app
**defaults to demo mode** — instant, keyless, bulletproof.

## Why it's defensible (beyond the base model)

The moat is the **rules corpus + verification layer**, not the model — the model is swappable. It's the
machine-readable API to the Indian state's benefits. Distribution: voice + vernacular + gig-platform and
CSC last-mile. Monetization: success-fee lead-gen to lenders/insurers on the credit and insurance schemes.

## Positioning

*myScheme filters. Jugalbandi retrieved (and got shut down). Haqdarshak sends a person. None of them
**reasons** over eligibility — the actual hard part, and the only thing a frontier LLM does that a
questionnaire and an agent network structurally cannot.*

See [`PITCH.md`](./PITCH.md) for the 3-minute pitch.

---
*Scheme data is compiled from official government sources (cited per scheme in `data/schemes.md`) and is a
prototype — verify a specific citizen's entitlement against the current official guidelines before acting.*
