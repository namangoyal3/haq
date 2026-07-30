# Haq — the 3-minute pitch

> **Haq** (हक़ / حق) = *"what is rightfully yours."* The agent that gets you the government money you're owed.

## Opening (person-first, live reasoning, no stats, no Jugalbandi)

> "This is **Ravi**. He rides for Swiggy in Bengaluru — but he's from Bihar. Right now the Indian state owes
> him a **₹3,000-a-month pension for life** and over **₹4 lakh in insurance, housing and credit** he will
> never claim — because no one can tell him which schemes he qualifies for **across two states**. Watch an
> agent do it in ninety seconds."

## Beat order (~2:15 talk + ~45s live agent)

1. **INTERVIEW (10s)** — Haq reads Ravi's one-paragraph life story and asks the ONE question that flips
   eligibility: *"Do you get EPF from Swiggy, or are you fully informal?"* Active reasoning, not a form.
2. **REASON (15s)** — Claude proposes six candidate schemes with a one-line rationale each. Talk over it.
3. **VERIFY — THE MOMENT (30s)** — the deterministic engine accepts four, and **REJECTS one Claude proposed**:
   the *Karnataka State Gig Workers Welfare* benefit — citing the exact rule: *state-bound, needs Karnataka
   domicile; benefits don't port across states.* Then it routes him to the **portable central** schemes a
   Bengaluru agent would miss (e-Shram, PM-SYM — they follow him anywhere).
   > *"Claude proposed it. Our own engine overruled it, correctly, in public. Haq structurally cannot lie to
   > a poor person about money."*
   **Jugalbandi KO (right here, not the opener):** *"That exact failure — an LLM hallucinating over Indian
   schemes — is what got the last attempt, Jugalbandi by AI4Bharat and Microsoft, deprecated. We fixed it by design."*
4. **EVAL NUMBER on screen (10s)** — *"6 proposed · 5 verified · 1 overruled · 83% precision · ₹36,000/yr
   pension + ₹4,45,000 one-time unlocked · **0 hallucinated verdicts** — on 15 fully-encoded schemes."*
   (For Sunita the engine verifies **7** though Claude proposed 6 — it also surfaces two schemes Claude missed.)
   When they ask "only 15?" → *"Fifteen, done right. Watch what real reasoning over fifteen looks like — then
   imagine the corpus as the moat."*
5. **ACT — falsifiable end state (20s)** — the **pre-filled e-Shram application** + document checklist appears.
   Discovery to *done*, not advice.
6. **Zoom to audacity + venture (30s)** — *"One worker, ninety seconds. This engine is the machine-readable
   **API to the Indian state's benefits** — the rules corpus is the moat, the model is swappable. Distribution
   through the gig platforms and CSC centres; monetised as success-fee lead-gen to lenders and insurers on the
   credit and insurance schemes."*
7. **Close (10s)** — *"The state already said yes to this money. **Haq is the agent that goes and gets it.**"*

*(Voice folds into beat 1 as one line: "Ravi spoke this in Hindi.")*

## Why it wins (map to the rubric)
- **Frontier capability / category redefinition:** eligibility *reasoning* over contradictory, state-bound
  rules — the whitespace myScheme (filters), Haqdarshak (sends a human), and Jugalbandi (retrieved, hallucinated,
  deprecated) all miss. "Everyone looks up or walks up — none of them reasons."
- **Depth of Claude:** the agent proposes and drafts; a deterministic engine verifies — and the verifier
  *publicly overrules the model*. Verification + an eval number is the winning pattern.
- **Ethical alignment (25% of the rubric):** the deterministic-truth layer makes it *structurally impossible*
  to lie to a poor person about money they're owed.
- **Billion-dollar / infrastructure + Elevation lens:** 1.4B people, lakhs of crores unclaimed; defensible
  beyond the base model (the rules corpus); voice + vernacular + gig-platform distribution.

## The one-line rebuttal to "that already exists"
*"myScheme filters, Jugalbandi retrieved (and got shut down), Haqdarshak sends a person. None of them reasons
over eligibility — which is the actual hard part, and the only thing a frontier LLM does that a questionnaire
and an agent network structurally cannot."*
