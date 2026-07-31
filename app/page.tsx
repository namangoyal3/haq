"use client";

import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import type {
  CitizenProfile,
  DemoPersona,
  FilledApplication,
  GenerateResponse,
  HaqResult,
  SchemeVerdict,
} from "@/types/contract";

// ---------- helpers ----------

const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

const LANGS = [
  { code: "en", label: "English", speech: "en-IN" },
  { code: "hi", label: "हिंदी", speech: "hi-IN" },
  { code: "kn", label: "ಕನ್ನಡ", speech: "kn-IN" },
];

// Fields a clarifying question answers with Yes/No rather than free text.
const BOOLEAN_FIELDS = new Set<keyof CitizenProfile>([
  "ownsCultivableLand", "worksInUnorganisedSector", "belowPovertyLine", "ownsPuccaHouse",
  "girlChildUnder10", "isPregnantOrLactating", "isIncomeTaxPayer", "isEPFOmember",
  "isESICmember", "hasAadhaar", "isInAwaasPlusList", "isGovtEmployee", "registeredOnStateWelfareBoard",
]);

// Browser Web Speech API (not in lib.dom for all targets).
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onend: () => void;
  onerror: () => void;
  start: () => void;
  stop: () => void;
}
type SRCtor = new () => SpeechRecognitionLike;
const getSR = (): SRCtor | undefined => {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

// SSR-safe client flag without setState-in-effect.
const useHydrated = () => useSyncExternalStore(() => () => {}, () => true, () => false);

const STEPS = ["Interview", "Reason", "Verify", "Act"];

// ---------- page ----------

export default function Page() {
  const hydrated = useHydrated();
  const srAvailable = hydrated && !!getSR();

  const [story, setStory] = useState("");
  const [lang, setLang] = useState("en");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<HaqResult | null>(null);
  const [source, setSource] = useState("");
  const [fellBack, setFellBack] = useState(false);
  const [fromStory, setFromStory] = useState(false); // did the current result come from a typed story?
  const lastProfile = useRef<CitizenProfile>({});
  const [listening, setListening] = useState(false);
  const recRef = useRef<SpeechRecognitionLike | null>(null);

  const run = useCallback(async (body: Record<string, unknown>, wasStory: boolean) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as GenerateResponse;
      if (!data.ok) {
        setError(data.error);
        return;
      }
      setResult(data.result);
      lastProfile.current = data.result.profile;
      setSource(data.source);
      setFellBack(data.fellBackFromLive);
      setFromStory(wasStory);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, []);

  const submitStory = () => {
    if (!story.trim()) return;
    const profile: CitizenProfile = { story: story.trim() };
    lastProfile.current = profile;
    run({ profile, mode: "live", language: lang }, true);
  };
  const runDemo = (persona: DemoPersona) => {
    lastProfile.current = {};
    run({ profile: {}, mode: "demo", demoPersona: persona, language: lang }, false);
  };
  const answerQuestion = (field: keyof CitizenProfile, value: unknown) => {
    run({ profile: lastProfile.current, mode: "live", language: lang, answeredField: { field, value } }, true);
  };

  const toggleMic = () => {
    const SR = getSR();
    if (!SR) return;
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const rec = new SR();
    rec.lang = LANGS.find((l) => l.code === lang)?.speech ?? "en-IN";
    rec.interimResults = false;
    rec.onresult = (e) => {
      const t = e.results?.[0]?.[0]?.transcript;
      if (t) setStory((s) => (s ? s + " " : "") + t);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  };

  return (
    <main className="mx-auto max-w-3xl px-5 pb-24 pt-12 sm:pt-16">
      <Header />

      <section className="card-canvas hover-lift rise mt-10" aria-label="Tell Haq about yourself">
        <label htmlFor="story" className="font-display text-2xl text-[var(--ink)]">
          Tell Haq about yourself
        </label>
        <p className="mt-1 text-[15px] text-[var(--muted)]">
          Your work, your family, where you&apos;re from, roughly what you earn. In your own words — Haq works out the rest.
        </p>
        <div className="relative mt-4">
          <textarea
            id="story"
            value={story}
            onChange={(e) => setStory(e.target.value)}
            rows={4}
            placeholder="e.g. I ride for Swiggy in Bengaluru but I'm from Bihar. About ₹14,000 a month, no PF…"
            className="field w-full resize-none pr-12 text-[15px] leading-relaxed"
          />
          {srAvailable && (
            <button
              type="button"
              onClick={toggleMic}
              aria-pressed={listening}
              aria-label={listening ? "Stop voice input" : "Speak your story"}
              title="Speak your story"
              className={`absolute right-2.5 top-2.5 grid h-9 w-9 place-items-center rounded-full border transition ${
                listening ? "border-[var(--primary)] bg-[rgba(204,120,92,0.12)]" : "border-[var(--hairline)] bg-[var(--canvas)]"
              }`}
            >
              <span aria-hidden>🎙️</span>
            </button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-medium uppercase tracking-widest text-[var(--muted-soft)]">Language</span>
          {LANGS.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => setLang(l.code)}
              className="rounded-md px-3 py-1.5 text-sm font-medium transition"
              style={
                lang === l.code
                  ? { background: "var(--surface-card)", color: "var(--ink)" }
                  : { color: "var(--muted)" }
              }
            >
              {l.label}
            </button>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button type="button" onClick={submitStory} disabled={loading || !story.trim()} className="btn-primary">
            {loading ? "Haq is working…" : "Find what I'm owed"}
          </button>
          <span className="text-sm text-[var(--muted-soft)]">or watch a case:</span>
          <button type="button" onClick={() => runDemo("ravi")} disabled={loading} className="btn-secondary">
            Ravi · migrant gig worker
          </button>
          <button type="button" onClick={() => runDemo("sunita")} disabled={loading} className="btn-secondary">
            Sunita · farmer
          </button>
        </div>
        {srAvailable && (
          <p className="mt-3 text-xs text-[var(--muted-soft)]">🎙️ Tap the mic to speak — in Hindi, Kannada or English.</p>
        )}
      </section>

      {error && (
        <p role="alert" className="rise mt-5 rounded-xl border px-4 py-3 text-sm" style={{ borderColor: "var(--error)", color: "var(--error)", background: "rgba(198,69,69,0.06)" }}>
          {error}
        </p>
      )}

      {result && !error && (
        <Transcript
          result={result}
          source={source}
          fellBack={fellBack}
          fromStory={fromStory}
          loading={loading}
          onAnswer={answerQuestion}
        />
      )}

      <Footer />
    </main>
  );
}

// ---------- header ----------

function Header() {
  return (
    <header>
      <div className="flex items-baseline gap-3">
        <h1 className="font-display text-6xl leading-none text-[var(--ink)] sm:text-7xl">
          हक़ <span className="text-[var(--primary)]">Haq</span>
        </h1>
      </div>
      <p className="mt-4 max-w-xl text-lg leading-relaxed text-[var(--body)]">
        The agent that gets you the government money you&apos;re owed —{" "}
        <span className="font-display text-xl italic text-[var(--ink)]">and can&apos;t lie about it.</span>
      </p>
    </header>
  );
}

// ---------- transcript ----------

interface TranscriptProps {
  result: HaqResult;
  source: string;
  fellBack: boolean;
  fromStory: boolean;
  loading: boolean;
  onAnswer: (field: keyof CitizenProfile, value: unknown) => void;
}

function Transcript({ result, source, fellBack, fromStory, loading, onAnswer }: TranscriptProps) {
  return (
    <div className={`mt-10 space-y-7 ${loading ? "opacity-50" : ""}`} aria-live="polite">
      <StepRail />

      {fellBack && (
        <div className="rise rounded-xl border px-4 py-3 text-sm" style={{ borderColor: "var(--warning)", background: "rgba(212,160,23,0.08)", color: "#8a6d00" }}>
          <strong>This is an example case, not your details.</strong> Live reasoning over your own story needs the
          model enabled here — the numbers below belong to a sample person.
        </div>
      )}

      <p className="rise text-[15px] leading-relaxed text-[var(--body)]">
        <span className="badge mr-2 align-middle">Haq</span>
        {result.narrative}
      </p>

      {result.clarifyingQuestion && (
        <InterviewBubble q={result.clarifyingQuestion} answerable={fromStory} onAnswer={onAnswer} />
      )}

      <EvalBar stats={result.stats} />

      <section>
        <h2 className="font-display text-3xl text-[var(--ink)]">The evidence chain</h2>
        <p className="mb-4 mt-1 text-[15px] text-[var(--muted)]">
          Claude proposed candidates. The engine checked every one against the encoded rules — and shows its work.
        </p>
        <div className="space-y-3">
          {result.verdicts.map((v) => (
            <VerdictCard key={v.schemeId} v={v} />
          ))}
        </div>
      </section>

      {result.filledApplications.length > 0 && (
        <section>
          <h2 className="font-display text-3xl text-[var(--ink)]">Ready to submit</h2>
          <p className="mb-4 mt-1 text-[15px] text-[var(--muted)]">
            Not advice — the actual pre-filled applications. Discovery to done.
          </p>
          <div className="space-y-3">
            {result.filledApplications.map((a) => (
              <FilledAppCard key={a.schemeId} a={a} />
            ))}
          </div>
        </section>
      )}

      <p className="text-xs text-[var(--muted-soft)]">
        <span className="badge-line mr-2">{source === "cloud" ? "live · Claude" : "example"}</span>
        Every eligibility verdict and every rupee here is computed by the deterministic engine, not the model.
      </p>
    </div>
  );
}

function StepRail() {
  return (
    <div className="rise flex flex-wrap items-center gap-x-5 gap-y-2">
      {STEPS.map((step, i) => (
        <div key={step} className="flex items-center gap-3">
          <span className="step step-on">
            <span className="step-dot" />
            {step}
          </span>
          {i < STEPS.length - 1 && <span aria-hidden className="text-[var(--hairline)]">·</span>}
        </div>
      ))}
    </div>
  );
}

function InterviewBubble({
  q,
  answerable,
  onAnswer,
}: {
  q: NonNullable<HaqResult["clarifyingQuestion"]>;
  answerable: boolean;
  onAnswer: (field: keyof CitizenProfile, value: unknown) => void;
}) {
  const [text, setText] = useState("");
  const isBool = BOOLEAN_FIELDS.has(q.field);
  return (
    <div className="card rise">
      <div className="badge-coral inline-block">Interview · the one question that matters</div>
      <p className="mt-3 font-display text-2xl leading-snug text-[var(--ink)]">“{q.question}”</p>
      <p className="mt-2 text-sm text-[var(--muted)]">Why Haq asks: {q.why}</p>
      {answerable && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {isBool ? (
            <>
              <button type="button" className="btn-primary" onClick={() => onAnswer(q.field, true)}>Yes</button>
              <button type="button" className="btn-secondary" onClick={() => onAnswer(q.field, false)}>No</button>
            </>
          ) : (
            <>
              <input
                className="field w-56 text-sm"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Type your answer…"
                aria-label="Your answer"
              />
              <button type="button" className="btn-primary" disabled={!text.trim()} onClick={() => onAnswer(q.field, text.trim())}>
                Continue
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function EvalBar({ stats }: { stats: HaqResult["stats"] }) {
  const cells: { label: string; value: string }[] = [
    { label: "Claude proposed", value: String(stats.proposedByClaude) },
    { label: "Engine verified", value: String(stats.verifiedEligible) },
    { label: "Overruled", value: String(stats.overruledClaude) },
    { label: "Need info", value: String(stats.needInfo) },
    { label: "Precision", value: stats.proposedByClaude === 0 ? "—" : Math.round(stats.enginePrecision * 100) + "%" },
  ];
  return (
    <div className="card-dark rise">
      <div className="flex flex-wrap items-end gap-x-10 gap-y-5">
        <div>
          <div className="text-xs uppercase tracking-widest text-[var(--on-dark-soft)]">Recurring / year</div>
          <div className="font-display mt-1 text-5xl text-[var(--on-dark)] sm:text-6xl">{inr(stats.totalAnnualValue)}</div>
        </div>
        <div>
          <div className="text-xs uppercase tracking-widest text-[var(--on-dark-soft)]">One-time benefits &amp; cover</div>
          <div className="font-display mt-1 text-5xl text-[var(--on-dark)] sm:text-6xl">{inr(stats.totalOneTimeValue)}</div>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap gap-x-8 gap-y-3 border-t pt-5" style={{ borderColor: "rgba(255,255,255,0.12)" }}>
        {cells.map((c) => (
          <div key={c.label}>
            <div className="text-xs uppercase tracking-wider text-[var(--on-dark-soft)]">{c.label}</div>
            <div className="mt-0.5 text-lg font-semibold text-[var(--on-dark)]">{c.value}</div>
          </div>
        ))}
        <div className="ml-auto self-center rounded-full px-3 py-1 text-xs font-medium" style={{ background: "rgba(93,184,114,0.18)", color: "#8fe0a6" }}>
          0 hallucinated verdicts
        </div>
      </div>
    </div>
  );
}

function VerdictCard({ v }: { v: SchemeVerdict }) {
  const pill =
    v.verdict === "eligible" ? "pill-eligible" : v.verdict === "need_info" ? "pill-need" : "pill-ineligible";
  const pillText = v.verdict === "eligible" ? "✓ eligible" : v.verdict === "need_info" ? "? need info" : "✗ not eligible";
  return (
    <article className={`card hover-lift rise ${v.engineOverruledClaude ? "overrule" : ""}`}>
      {v.engineOverruledClaude && (
        <div className="badge-coral mb-3 inline-block">⚡ Claude proposed this — the engine overruled it</div>
      )}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-xl leading-snug text-[var(--ink)]">{v.schemeName}</h3>
          <div className="text-xs text-[var(--muted-soft)]">{v.ministry}</div>
        </div>
        <span className={`pill ${pill}`}>{pillText}</span>
      </div>
      <div className="mt-2.5 text-[15px] font-medium text-[var(--body-strong)]">{v.benefitLabel}</div>
      <p className="mt-1.5 text-[15px] leading-relaxed text-[var(--body)]">{v.reason}</p>
      <div className="cited mt-3">rule: {v.citedRule}</div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="badge-line">{v.portability === "central-portable" ? "central · portable" : "state-bound"}</span>
        {v.claudeProposed && !v.engineOverruledClaude && <span className="badge-line">claude proposed</span>}
        <a href={v.sourceUrl} target="_blank" rel="noreferrer" className="text-link text-xs">
          official source ↗
        </a>
      </div>
    </article>
  );
}

function FilledAppCard({ a }: { a: FilledApplication }) {
  return (
    <article className="card-canvas hover-lift rise">
      <div className="flex items-center gap-2">
        <span aria-hidden className="text-lg">📄</span>
        <h3 className="font-display text-xl text-[var(--ink)]">{a.formTitle}</h3>
      </div>
      <dl className="mt-3 grid grid-cols-1 gap-x-8 gap-y-1.5 sm:grid-cols-2">
        {a.fields.map((f, i) => (
          <div key={i} className="flex justify-between gap-3 border-b border-dashed pb-1 text-sm" style={{ borderColor: "var(--hairline)" }}>
            <dt className="text-[var(--muted)]">{f.label}</dt>
            <dd className="text-right font-medium text-[var(--ink)]">{f.value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4">
        <div className="text-xs font-medium uppercase tracking-wider text-[var(--muted-soft)]">Documents needed</div>
        <ul className="mt-1.5 space-y-1">
          {a.documentChecklist.map((d, i) => (
            <li key={i} className="flex items-center gap-2 text-sm text-[var(--body)]">
              <span aria-hidden style={{ color: d.haveIt ? "var(--success)" : "var(--muted-soft)" }}>{d.haveIt ? "✓" : "○"}</span>
              {d.doc}
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-4 text-sm font-medium text-[var(--primary)]">{a.nextStep}</p>
    </article>
  );
}

function Footer() {
  return (
    <footer className="mt-20 border-t pt-6 text-xs leading-relaxed text-[var(--muted-soft)]" style={{ borderColor: "var(--hairline)" }}>
      Haq reasons with Claude; a deterministic rules engine owns every verdict and every rupee — so it
      structurally cannot lie about eligibility or amounts. Prototype; verify against official guidelines before acting.
    </footer>
  );
}
