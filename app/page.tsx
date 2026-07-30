"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  DemoPersona,
  FilledApplication,
  GenerateResponse,
  HaqResult,
  SchemeVerdict,
} from "@/types/contract";

// ---------- helpers ----------

const inr = (n: number) => "₹" + n.toLocaleString("en-IN");
const pct = (n: number) => Math.round(n * 100) + "%";

const LANGS: { code: string; label: string; speech: string }[] = [
  { code: "en", label: "English", speech: "en-IN" },
  { code: "hi", label: "हिंदी", speech: "hi-IN" },
  { code: "kn", label: "ಕನ್ನಡ", speech: "kn-IN" },
];

// Minimal typing for the browser Web Speech API (not in lib.dom for all targets).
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

const STEPS = ["INTERVIEW", "REASON", "VERIFY", "ACT"] as const;

// ---------- page ----------

export default function Page() {
  const [story, setStory] = useState("");
  const [lang, setLang] = useState("en");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<HaqResult | null>(null);
  const [source, setSource] = useState<string>("");
  const [listening, setListening] = useState(false);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const [srAvailable, setSrAvailable] = useState(false);

  useEffect(() => {
    setSrAvailable(!!getSR());
    try {
      const saved = localStorage.getItem("haq:last");
      if (saved) {
        const p = JSON.parse(saved) as { result: HaqResult; source: string };
        setResult(p.result);
        setSource(p.source);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const run = useCallback(async (body: Record<string, unknown>) => {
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
      setSource(data.source);
      try {
        localStorage.setItem("haq:last", JSON.stringify({ result: data.result, source: data.source }));
      } catch {
        /* ignore */
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, []);

  const submitStory = () => {
    if (!story.trim()) return;
    run({ profile: { story: story.trim() }, mode: "live", language: lang });
  };
  const runDemo = (persona: DemoPersona) => run({ profile: {}, mode: "demo", demoPersona: persona, language: lang });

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
    <main className="mx-auto max-w-3xl px-5 pb-24 pt-10 sm:pt-14">
      <Header />

      <section className="surface rise mt-8 p-5 sm:p-6" aria-label="Tell Haq about yourself">
        <label htmlFor="story" className="text-sm font-semibold text-[var(--ink)]">
          Tell Haq about yourself — in your own words
        </label>
        <p className="mt-1 text-sm text-[var(--ink-faint)]">
          Your work, your family, where you&apos;re from, roughly what you earn. Haq figures out the rest.
        </p>
        <div className="relative mt-3">
          <textarea
            id="story"
            value={story}
            onChange={(e) => setStory(e.target.value)}
            rows={4}
            placeholder="e.g. I ride for Swiggy in Bengaluru but I'm from Bihar. About ₹14,000 a month, no PF…"
            className="w-full resize-none rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-4 pr-12 text-[15px] leading-relaxed outline-none placeholder:text-[var(--ink-faint)]"
          />
          {srAvailable && (
            <button
              type="button"
              onClick={toggleMic}
              aria-pressed={listening}
              aria-label={listening ? "Stop voice input" : "Speak your story"}
              title="Speak your story"
              className={`absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full border transition ${
                listening ? "animate-pulse border-[var(--saffron)] bg-[var(--saffron-soft)]" : "border-[var(--line)] bg-[var(--card)]"
              }`}
            >
              <span aria-hidden>🎙️</span>
            </button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-[var(--ink-faint)]">Language</span>
          {LANGS.map((l) => (
            <button key={l.code} type="button" onClick={() => setLang(l.code)} className={`chip ${lang === l.code ? "chip-on" : ""}`}>
              {l.label}
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" onClick={submitStory} disabled={loading || !story.trim()} className="cta px-5 py-2.5 text-sm">
            {loading ? "Haq is working…" : "Find what I'm owed →"}
          </button>
          <span className="text-xs text-[var(--ink-faint)]">or watch a live case:</span>
          <button type="button" onClick={() => runDemo("ravi")} disabled={loading} className="ghost px-3.5 py-2 text-sm">
            ▶ Ravi — migrant gig worker
          </button>
          <button type="button" onClick={() => runDemo("sunita")} disabled={loading} className="ghost px-3.5 py-2 text-sm">
            ▶ Sunita — farmer
          </button>
        </div>
        {srAvailable && (
          <p className="mt-2 text-xs text-[var(--ink-faint)]">🎙️ Tap the mic to speak — in Hindi, Kannada or English.</p>
        )}
      </section>

      {error && (
        <p role="alert" className="rise mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      )}

      {result && !error && <Transcript result={result} source={source} loading={loading} />}

      <Footer />
    </main>
  );
}

// ---------- sections ----------

function Header() {
  return (
    <header>
      <h1 className="font-display text-5xl font-bold leading-none tracking-tight text-[var(--ink)] sm:text-6xl">
        हक़ <span className="text-[var(--saffron)]">Haq</span>
      </h1>
      <p className="mt-3 max-w-xl text-lg text-[var(--ink-soft)]">
        The agent that gets you the government money you&apos;re owed —{" "}
        <span className="font-display italic text-[var(--ink)]">and can&apos;t lie about it.</span>
      </p>
    </header>
  );
}

function Transcript({ result, source, loading }: { result: HaqResult; source: string; loading: boolean }) {
  const s = result.stats;
  return (
    <div className={`mt-8 space-y-6 ${loading ? "opacity-50" : ""}`} aria-live="polite">
      <StepRail />

      <p className="rise text-[15px] text-[var(--ink-soft)]">
        <span className="badge mr-2">Haq</span>
        {result.narrative}
      </p>

      {result.clarifyingQuestion && (
        <div className="surface rise p-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-[var(--saffron)]">Interview · the one question that matters</div>
          <p className="mt-1 text-[15px] font-medium text-[var(--ink)]">“{result.clarifyingQuestion.question}”</p>
          <p className="mt-1 text-xs text-[var(--ink-faint)]">Why Haq asks: {result.clarifyingQuestion.why}</p>
        </div>
      )}

      <EvalBar stats={s} />

      <div>
        <h2 className="font-display text-xl font-semibold text-[var(--ink)]">The evidence chain</h2>
        <p className="mb-3 mt-0.5 text-sm text-[var(--ink-faint)]">
          Claude proposed candidates. The engine checked every one against the encoded rules — and shows its work.
        </p>
        <div className="space-y-3">
          {result.verdicts.map((v) => (
            <VerdictCard key={v.schemeId} v={v} />
          ))}
        </div>
      </div>

      {result.filledApplications.length > 0 && (
        <div>
          <h2 className="font-display text-xl font-semibold text-[var(--ink)]">Ready to submit</h2>
          <p className="mb-3 mt-0.5 text-sm text-[var(--ink-faint)]">
            Not advice — the actual pre-filled applications. Discovery to done.
          </p>
          <div className="space-y-3">
            {result.filledApplications.map((a) => (
              <FilledAppCard key={a.schemeId} a={a} />
            ))}
          </div>
        </div>
      )}

      <p className="text-xs text-[var(--ink-faint)]">
        <span className="badge mr-2">{source === "cloud" ? "live · Claude" : "demo"}</span>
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
          {i < STEPS.length - 1 && <span className="text-[var(--line)]" aria-hidden>——</span>}
        </div>
      ))}
    </div>
  );
}

function EvalBar({ stats }: { stats: HaqResult["stats"] }) {
  const cells: { label: string; value: string }[] = [
    { label: "Claude proposed", value: String(stats.proposedByClaude) },
    { label: "Engine verified", value: String(stats.verifiedEligible) },
    { label: "Overruled", value: String(stats.overruledClaude) },
    { label: "Precision", value: pct(stats.enginePrecision) },
  ];
  return (
    <div className="eval-bar rise p-5 sm:p-6">
      <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
        <div>
          <div className="text-xs uppercase tracking-wide text-white/60">Recurring / year</div>
          <div className="eval-num text-4xl sm:text-5xl">{inr(stats.totalAnnualValue)}</div>
        </div>
        <div>
          <div className="text-xs uppercase tracking-wide text-white/60">One-time benefits &amp; cover</div>
          <div className="eval-num text-4xl sm:text-5xl">{inr(stats.totalOneTimeValue)}</div>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap gap-x-8 gap-y-2 border-t border-white/15 pt-4">
        {cells.map((c) => (
          <div key={c.label}>
            <div className="text-xs uppercase tracking-wide text-white/55">{c.label}</div>
            <div className="text-lg font-semibold">{c.value}</div>
          </div>
        ))}
        <div className="ml-auto self-center rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white/90">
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
    <article className={`surface rise p-4 ${v.engineOverruledClaude ? "overrule" : ""}`}>
      {v.engineOverruledClaude && (
        <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--saffron-soft)] px-2.5 py-1 text-xs font-bold text-[var(--saffron)]">
          ⚡ Claude proposed this — the engine OVERRULED it
        </div>
      )}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold leading-snug text-[var(--ink)]">{v.schemeName}</h3>
          <div className="text-xs text-[var(--ink-faint)]">{v.ministry}</div>
        </div>
        <span className={`pill ${pill}`}>{pillText}</span>
      </div>
      <div className="mt-2 text-sm font-medium text-[var(--ink-soft)]">{v.benefitLabel}</div>
      <p className="mt-1.5 text-sm text-[var(--ink-soft)]">{v.reason}</p>
      <div className="cited mt-2">rule: {v.citedRule}</div>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <span className="badge">{v.portability === "central-portable" ? "central · portable" : "state-bound"}</span>
        {v.claudeProposed && !v.engineOverruledClaude && <span className="badge">claude proposed</span>}
        <a href={v.sourceUrl} target="_blank" rel="noreferrer" className="text-xs font-medium text-[var(--saffron)] underline underline-offset-2">
          official source ↗
        </a>
      </div>
    </article>
  );
}

function FilledAppCard({ a }: { a: FilledApplication }) {
  return (
    <article className="surface rise p-4">
      <div className="flex items-center gap-2">
        <span aria-hidden className="text-lg">📄</span>
        <h3 className="font-semibold text-[var(--ink)]">{a.formTitle}</h3>
      </div>
      <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1.5 sm:grid-cols-2">
        {a.fields.map((f, i) => (
          <div key={i} className="flex justify-between gap-3 border-b border-dashed border-[var(--line)] pb-1 text-sm">
            <dt className="text-[var(--ink-faint)]">{f.label}</dt>
            <dd className="text-right font-medium text-[var(--ink)]">{f.value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3">
        <div className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-faint)]">Documents needed</div>
        <ul className="mt-1 space-y-1">
          {a.documentChecklist.map((d, i) => (
            <li key={i} className="flex items-center gap-2 text-sm text-[var(--ink-soft)]">
              <span aria-hidden>{d.haveIt ? "✓" : "○"}</span>
              {d.doc}
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-3 text-sm font-medium text-[var(--saffron)]">{a.nextStep}</p>
    </article>
  );
}

function Footer() {
  return (
    <footer className="mt-16 border-t border-[var(--line)] pt-5 text-xs text-[var(--ink-faint)]">
      Haq reasons with Claude; a deterministic rules engine owns every verdict and every rupee — so it
      structurally cannot lie about eligibility or amounts. Prototype; verify against official guidelines before acting.
    </footer>
  );
}
