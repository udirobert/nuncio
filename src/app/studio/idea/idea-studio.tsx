"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { IdeaPaper } from "@/components/idea-paper";
import { APP_ROUTES } from "@/lib/navigation";
import {
  WALK_EXAMPLE,
  ideaText,
  sourceHref,
  sourceLooksLikeUrl,
} from "@/lib/idea";
import type { IdeaDraft, IdeaFormat } from "@/lib/idea";
import { DispatchScene, newScene, WALK_SCENE } from "./dispatch-scene";
import type { SceneState } from "./dispatch-scene";

/**
 * The idea studio — a three-step, entirely local drafting desk. Nothing is
 * generated, fetched, persisted or sent; the sender writes every word and the
 * preview is the same IdeaPaper the landing page shows.
 */

const EMPTY_DRAFT: IdeaDraft = {
  author: "",
  source: "",
  passage: "",
  take: "",
  sender: "",
  headline: "",
  question: "",
  format: "note",
  presenter: false,
};

const STEPS = ["Source", "Format", "Review"] as const;

const MAX = {
  author: 120,
  source: 200,
  passage: 600,
  take: 900,
  sender: 80,
  headline: 140,
  question: 200,
} as const;

const SUGGESTED_QUESTION = "Where would you test this first?";

const FORMAT_OPTIONS: {
  id: IdeaFormat;
  title: string;
  purpose: string;
  icon: React.ReactNode;
}[] = [
  {
    id: "note",
    title: "Personal note",
    purpose: "A short letter — their words, your take, your question.",
    icon: (
      <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.4">
        <rect x="3" y="6" width="18" height="13" rx="1.5" />
        <path d="M3.5 7l8.5 6 8.5-6" />
      </svg>
    ),
  },
  {
    id: "dispatch",
    title: "Future dispatch",
    purpose: "A fictional front page from 2030 — labelled as fiction throughout.",
    icon: (
      <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.4">
        <rect x="3" y="4" width="18" height="16" rx="1.5" />
        <path d="M6 8h12M6 12h7M6 15.5h7" />
        <rect x="15" y="12" width="4" height="4" />
      </svg>
    ),
  },
  {
    id: "counterpoint",
    title: "Counterpoint",
    purpose: "Their argument and your different reading, side by side.",
    icon: (
      <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.4">
        <rect x="3" y="5" width="8" height="14" rx="1.5" />
        <rect x="13" y="5" width="8" height="14" rx="1.5" strokeDasharray="3 2" />
      </svg>
    ),
  },
];

/** The five editorial checks the sender confirms with one explicit tick. */
const REVIEW_CHECKS = [
  "The quote and credit are accurate.",
  "I added more than a summary.",
  "It stands on its own without a pitch.",
  "The interpretation is mine.",
  "I have permission to use this material.",
] as const;

type ValidationField = keyof IdeaDraft | "scene-alt";
type FieldErrors = Partial<Record<ValidationField, string>>;

const inputClass = (invalid: boolean) =>
  `w-full rounded-xl border bg-white px-4 py-3 text-body-sm scroll-mt-24 transition-[color,background-color,border-color,opacity,box-shadow,transform] ${
    invalid ? "border-warm/60" : "border-cream-dark"
  }`;

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1.5 text-label-sm text-warm flex items-center gap-1" role="alert">
      <svg viewBox="0 0 16 16" className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5">
        <circle cx="8" cy="8" r="6" />
        <path d="M8 5v3.5M8 10.5v.5" />
      </svg>
      {message}
    </p>
  );
}

export default function IdeaStudio() {
  const searchParams = useSearchParams();
  const reducedMotion = useReducedMotion();

  // ?example=walk lands on step 2 fully populated so the recipient piece is
  // visible immediately — the fictional label travels with it.
  const startWithExample = searchParams?.get("example") === "walk";

  const [step, setStep] = useState(startWithExample ? 2 : 1);
  const [draft, setDraft] = useState<IdeaDraft>(startWithExample ? { ...WALK_EXAMPLE } : EMPTY_DRAFT);
  const [scene, setScene] = useState<SceneState>(() => newScene(startWithExample));
  const [exampleLoaded, setExampleLoaded] = useState(startWithExample);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [reviewed, setReviewed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const topRef = useRef<HTMLElement>(null);
  const mountedRef = useRef(false);

  // Move focus to the new step heading and land just under the fixed header —
  // on step changes only, never on first paint.
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    topRef.current?.scrollIntoView({ block: "start" });
    headingRef.current?.focus({ preventScroll: true });
  }, [step]);

  function clearReview() {
    setReviewed(false);
    setCopied(false);
    setCopyFailed(false);
  }

  function update<K extends keyof IdeaDraft>(key: K, value: IdeaDraft[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
    // Any edit voids the review.
    clearReview();
    setErrors((e) => (e[key] ? { ...e, [key]: undefined } : e));
    // Editing what the source *is* retires the example's city artwork — and
    // its sample scene text, unless the sender has already made it their own.
    if (key === "author" || key === "source" || key === "passage") {
      setExampleLoaded(false);
      setScene((s) => (s.scene === WALK_SCENE ? { ...s, scene: "" } : s));
    }
  }

  // The scene panel lives outside the draft — the image is a data URL that
  // must never be stringified into the draft or the exported text.
  function updateScene(patch: Partial<SceneState>) {
    setScene((s) => ({ ...s, ...patch }));
    clearReview();
    if (patch.alt !== undefined) {
      setErrors((e) => (e["scene-alt"] ? { ...e, "scene-alt": undefined } : e));
    }
  }

  function editedFrom(loaded: boolean) {
    const base = loaded ? WALK_EXAMPLE : EMPTY_DRAFT;
    const initial = newScene(loaded);
    return (
      JSON.stringify(draft) !== JSON.stringify(base) ||
      !!scene.image ||
      scene.scene !== initial.scene ||
      scene.direction !== initial.direction
    );
  }

  function loadExample() {
    if (editedFrom(exampleLoaded) && !window.confirm("Replace what you've written with the fictional example?")) {
      return;
    }
    setDraft({ ...WALK_EXAMPLE });
    setScene(newScene(true));
    setExampleLoaded(true);
    setErrors({});
    clearReview();
    setStep(2);
  }

  function startOver() {
    if (editedFrom(exampleLoaded) && !window.confirm("Discard this draft and start over?")) {
      return;
    }
    setDraft(EMPTY_DRAFT);
    setScene(newScene(false));
    setExampleLoaded(false);
    setErrors({});
    clearReview();
    setStep(1);
  }

  // `order` is DOM order — the first invalid field gets focus. If it lives
  // inside a closed <details>, open it synchronously so the target is visible.
  function focusFirstInvalid(errors: FieldErrors, order: ValidationField[]) {
    const first = order.find((field) => errors[field]);
    if (!first) return;
    const el = document.getElementById(`idea-${first}`);
    const details = el?.closest("details");
    if (details) details.open = true;
    el?.scrollIntoView({ block: "start", behavior: reducedMotion ? "auto" : "smooth" });
    el?.focus({ preventScroll: true });
  }

  function validateStep1(): boolean {
    const e: FieldErrors = {};
    if (!draft.passage.trim()) e.passage = "Paste the passage — the exact words that stayed with you.";
    if (!draft.author.trim()) e.author = "Who wrote it?";
    const source = draft.source.trim();
    if (!source) {
      e.source = "Where did it appear? A link, or the name of the piece.";
    } else if (sourceLooksLikeUrl(source) && !sourceHref(source)) {
      e.source = "That link won't open — check the address, or name the source instead.";
    }
    if (!draft.take.trim()) e.take = "What did it make you try, question or notice?";
    setErrors(e);
    focusFirstInvalid(e, ["passage", "author", "source", "take"]);
    return Object.keys(e).length === 0;
  }

  function validateStep2(): boolean {
    const e: FieldErrors = {};
    if (!draft.sender.trim()) e.sender = "How do you sign off?";
    if (!draft.question.trim()) e.question = "Leave them one question — or use the suggestion.";
    if (draft.format === "dispatch" && !draft.headline.trim()) {
      e.headline = "The dispatch needs your imagined headline.";
    }
    if (draft.format === "dispatch" && scene.image && !scene.alt.trim()) {
      e["scene-alt"] = "Add a short description for readers who can’t see the image.";
    }
    setErrors(e);
    focusFirstInvalid(e, ["headline", "scene-alt", "sender", "question"]);
    return Object.keys(e).length === 0;
  }

  function goNext() {
    if (step === 1 && !validateStep1()) return;
    if (step === 2 && !validateStep2()) return;
    setStep((s) => Math.min(3, s + 1));
  }

  async function copyReply() {
    try {
      await navigator.clipboard.writeText(ideaText(draft));
      setCopied(true);
      setCopyFailed(false);
    } catch {
      setCopied(false);
      setCopyFailed(true);
    }
  }

  const art =
    draft.format === "dispatch" && scene.image
      ? { src: scene.image, alt: scene.alt.trim() }
      : exampleLoaded && draft.format === "dispatch"
        ? "city"
        : "hills";
  const widthClass =
    step === 1 ? "max-w-[600px] mx-auto" : step === 3 ? "max-w-[1050px] mx-auto" : "max-w-[1160px] mx-auto";

  return (
    <main ref={topRef} className="flex-1 px-6 pt-24 pb-20 scroll-mt-20">
      <p aria-live="polite" role="status" className="sr-only">
        Step {step} of 3 — {STEPS[step - 1]}
      </p>

      <div className={widthClass}>
        {/* progress */}
        <nav aria-label="Progress" className="flex items-center gap-1.5 text-label-sm mb-8">
          {STEPS.map((label, i) => {
            const n = i + 1;
            const state = n < step ? "done" : n === step ? "current" : "pending";
            return (
              <span key={label} className="flex items-center gap-1.5 min-w-0">
                {i > 0 && <span className="text-ink-faint mx-1" aria-hidden>→</span>}
                <span
                  aria-current={state === "current" ? "step" : undefined}
                  className={
                    state === "current"
                      ? "text-accent font-medium"
                      : state === "done"
                        ? "text-ink"
                        : "text-ink-faint"
                  }
                >
                  {state === "done" ? "✓ " : `${n} `}
                  {label}
                </span>
              </span>
            );
          })}
        </nav>

        {/* ── Step 1 ─────────────────────────────────────────────── */}
        {step === 1 && (
          <div>
            <h1 ref={headingRef} tabIndex={-1} className="font-display text-4xl tracking-tight text-ink outline-none">
              What stayed with you?
            </h1>
            <p className="mt-2 text-body-sm text-ink-muted leading-relaxed">
              Their exact words first, then yours. Nothing is fetched — you bring the passage.
            </p>

            <div className="mt-8 space-y-5">
              <div>
                <label htmlFor="idea-passage" className="text-label-sm uppercase tracking-widest font-medium text-ink-muted block mb-1.5">
                  The passage
                </label>
                <textarea
                  id="idea-passage"
                  rows={3}
                  maxLength={MAX.passage}
                  value={draft.passage}
                  onChange={(e) => update("passage", e.target.value)}
                  aria-invalid={!!errors.passage}
                  aria-describedby={errors.passage ? "idea-passage-error" : undefined}
                  placeholder="The exact words — quote them, don't paraphrase."
                  className={`${inputClass(!!errors.passage)} resize-y`}
                />
                <FieldError id="idea-passage-error" message={errors.passage} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="idea-author" className="text-label-sm uppercase tracking-widest font-medium text-ink-muted block mb-1.5">
                    Author
                  </label>
                  <input
                    id="idea-author"
                    type="text"
                    maxLength={MAX.author}
                    value={draft.author}
                    onChange={(e) => update("author", e.target.value)}
                    aria-invalid={!!errors.author}
                    aria-describedby={errors.author ? "idea-author-error" : undefined}
                    placeholder="Who wrote it"
                    className={inputClass(!!errors.author)}
                  />
                  <FieldError id="idea-author-error" message={errors.author} />
                </div>
                <div>
                  <label htmlFor="idea-source" className="text-label-sm uppercase tracking-widest font-medium text-ink-muted block mb-1.5">
                    Source
                  </label>
                  <input
                    id="idea-source"
                    type="text"
                    maxLength={MAX.source}
                    value={draft.source}
                    onChange={(e) => update("source", e.target.value)}
                    aria-invalid={!!errors.source}
                    aria-describedby={errors.source ? "idea-source-error" : "idea-source-hint"}
                    placeholder="A link, or the name of the piece"
                    className={inputClass(!!errors.source)}
                  />
                  <FieldError id="idea-source-error" message={errors.source} />
                  {!errors.source && (
                    <p id="idea-source-hint" className="mt-1.5 text-label-base text-ink-muted">
                      Links open for the reader; a citation is shown as text.
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="idea-take" className="text-label-sm uppercase tracking-widest font-medium text-ink-muted block mb-1.5">
                  Your take
                </label>
                <textarea
                  id="idea-take"
                  rows={4}
                  maxLength={MAX.take}
                  value={draft.take}
                  onChange={(e) => update("take", e.target.value)}
                  aria-invalid={!!errors.take}
                  aria-describedby={errors.take ? "idea-take-error" : undefined}
                  placeholder="What did it make you try, question or notice?"
                  className={`${inputClass(!!errors.take)} resize-y`}
                />
                <FieldError id="idea-take-error" message={errors.take} />
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={goNext}
                className="btn-press rounded-xl bg-ink text-cream px-6 py-3.5 text-body-sm font-medium shadow-xl shadow-ink/15 hover:shadow-2xl hover:-translate-y-0.5 transition-[box-shadow,transform] duration-300 min-h-[44px]"
              >
                Continue →
              </button>
              <button
                type="button"
                onClick={loadExample}
                className="text-label-base uppercase tracking-widest font-medium text-ink-muted hover:text-accent transition-colors min-h-[44px]"
              >
                Try the fictional example
              </button>
              <Link
                href={APP_ROUTES.create}
                className="text-label-base text-ink-muted hover:text-ink transition-colors min-h-[44px] inline-flex items-center"
              >
                Looking for the video studio? →
              </Link>
            </div>
            <p className="mt-6 text-label-base text-ink-muted">
              This draft stays in this tab. Copy it before you leave. Nothing is sent.
            </p>
          </div>
        )}

        {/* ── Step 2 ─────────────────────────────────────────────── */}
        {step === 2 && (
          <div>
            <h1 ref={headingRef} tabIndex={-1} className="font-display text-4xl tracking-tight text-ink outline-none">
              How would you tell it?
            </h1>
            <p className="mt-2 text-body-sm text-ink-muted leading-relaxed max-w-[520px]">
              Switch formats to see your words on the page.
            </p>

            {exampleLoaded && (
              <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-cream-dark bg-cream-soft px-4 py-3">
                <p className="text-body-xs text-ink-muted">You’re editing a fictional example. Try a different format or make it your own.</p>
                <button
                  type="button"
                  onClick={startOver}
                  className="text-label-base uppercase tracking-widest font-medium text-accent hover:text-accent/80 transition-colors min-h-[44px]"
                >
                  Start your own →
                </button>
              </div>
            )}

            <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-10 items-start">
              <div className="space-y-6">
                <fieldset>
                  <legend className="sr-only">Choose a format</legend>
                  <div className="space-y-3">
                    {FORMAT_OPTIONS.map((opt) => {
                      const selected = draft.format === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => update("format", opt.id)}
                          aria-pressed={selected}
                          className={`w-full flex items-start gap-4 rounded-xl border px-4 py-4 text-left transition-[color,background-color,border-color,opacity,box-shadow,transform] ${
                            selected
                              ? "border-accent/50 bg-accent-soft/50 shadow-sm"
                              : "border-cream-dark bg-white hover:border-ink/20"
                          }`}
                        >
                          <span className={`shrink-0 mt-0.5 ${selected ? "text-accent" : "text-ink-faint"}`}>
                            {opt.icon}
                          </span>
                          <span className="min-w-0">
                            <span className="block text-body-sm font-medium text-ink">
                              {opt.title}
                            </span>
                            <span className="block text-body-xs text-ink-muted mt-0.5">
                              {opt.purpose}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                {draft.format === "dispatch" && (
                  <div className="space-y-4">
                    <div>
                      <label htmlFor="idea-headline" className="text-label-sm uppercase tracking-widest font-medium text-ink-muted block mb-1.5">
                        Your imagined headline
                      </label>
                      <input
                        id="idea-headline"
                        type="text"
                        maxLength={MAX.headline}
                        value={draft.headline}
                        onChange={(e) => update("headline", e.target.value)}
                        aria-invalid={!!errors.headline}
                        aria-describedby={errors.headline ? "idea-headline-error" : undefined}
                        placeholder="The 2030 front page you can see"
                        className={inputClass(!!errors.headline)}
                      />
                      <FieldError id="idea-headline-error" message={errors.headline} />
                    </div>
                    <DispatchScene scene={scene} onChange={updateScene} altError={errors["scene-alt"]} />
                    <label className="flex items-start gap-3 rounded-xl border border-cream-dark bg-white px-4 py-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.presenter}
                        onChange={(e) => update("presenter", e.target.checked)}
                        className="mt-1 h-4 w-4 accent-accent"
                      />
                      <span className="text-body-xs text-ink-muted leading-relaxed">
                        <span className="block font-medium text-ink">Feature Gabriel as the newsreader</span>
                        His portrait and fictional AI role appear below the headline.
                        You still sign the reply.
                      </span>
                    </label>
                  </div>
                )}

                <div>
                  <label htmlFor="idea-sender" className="text-label-sm uppercase tracking-widest font-medium text-ink-muted block mb-1.5">
                    Sign off as
                  </label>
                  <input
                    id="idea-sender"
                    type="text"
                    maxLength={MAX.sender}
                    value={draft.sender}
                    onChange={(e) => update("sender", e.target.value)}
                    aria-invalid={!!errors.sender}
                    aria-describedby={errors.sender ? "idea-sender-error" : undefined}
                    placeholder="Your name"
                    className={inputClass(!!errors.sender)}
                  />
                  <FieldError id="idea-sender-error" message={errors.sender} />
                </div>

                <div>
                  <label htmlFor="idea-question" className="text-label-sm uppercase tracking-widest font-medium text-ink-muted block mb-1.5">
                    Your question
                  </label>
                  <textarea
                    id="idea-question"
                    rows={2}
                    maxLength={MAX.question}
                    value={draft.question}
                    onChange={(e) => update("question", e.target.value)}
                    aria-invalid={!!errors.question}
                    aria-describedby={errors.question ? "idea-question-error" : undefined}
                    placeholder="The one question you leave them"
                    className={`${inputClass(!!errors.question)} resize-y`}
                  />
                  <FieldError id="idea-question-error" message={errors.question} />
                  {draft.question.trim() === "" && (
                    <button
                      type="button"
                      onClick={() => update("question", SUGGESTED_QUESTION)}
                      className="mt-1.5 text-label-base text-accent hover:text-accent/80 transition-colors"
                    >
                      Suggest: “{SUGGESTED_QUESTION}”
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="rounded-xl border border-ink/15 text-ink px-6 py-3.5 text-body-sm font-medium hover:bg-white transition-colors min-h-[44px]"
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    className="btn-press rounded-xl bg-ink text-cream px-6 py-3.5 text-body-sm font-medium shadow-xl shadow-ink/15 hover:shadow-2xl hover:-translate-y-0.5 transition-[box-shadow,transform] duration-300 min-h-[44px]"
                  >
                    Read it as they will →
                  </button>
                </div>
              </div>

              {/* live preview — the real recipient piece, updating as you type */}
              <motion.div
                initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={reducedMotion ? { duration: 0 } : { duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="lg:sticky lg:top-24 min-w-0"
              >
                <IdeaPaper draft={draft} art={art} className="rounded-sm shadow-lg shadow-ink/5" />
                <p className="mt-3 text-label-base text-ink-muted">
                  Preview — updates as you write.
                </p>
              </motion.div>
            </div>
          </div>
        )}

        {/* ── Step 3 ─────────────────────────────────────────────── */}
        {step === 3 && (
          <div data-idea-review={reviewed ? "ready" : "draft"}>
            <h1 ref={headingRef} tabIndex={-1} className="font-display text-4xl tracking-tight text-ink outline-none">
              Read it as they will
            </h1>
            <p className="mt-2 mb-6 text-body-sm text-ink-muted leading-relaxed max-w-[520px]">
              This is the whole piece — their words, your take, the question.
              Nothing sits behind it.
            </p>
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-10 items-start">
              <IdeaPaper draft={draft} art={art} className="rounded-sm shadow-lg shadow-ink/5 min-w-0" />

              <aside className="space-y-5 min-w-0">
                <div className="rounded-2xl border border-cream-dark bg-white p-5">
                  <h2 className="text-label-sm uppercase tracking-widest font-medium text-ink mb-3">
                    Before you share
                  </h2>
                  <ul className="space-y-1.5 text-body-xs text-ink-muted leading-relaxed list-disc pl-4">
                    {REVIEW_CHECKS.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                  <label className="mt-4 flex items-start gap-2.5 cursor-pointer border-t border-cream-dark pt-4">
                    <input
                      type="checkbox"
                      checked={reviewed}
                      onChange={(e) => {
                        setReviewed(e.target.checked);
                        if (!e.target.checked) {
                          setCopied(false);
                          setCopyFailed(false);
                        }
                      }}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-accent"
                    />
                    <span className="text-body-xs font-medium text-ink leading-relaxed">
                      {exampleLoaded
                        ? "I've reviewed this fictional example"
                        : "I've checked all five"}
                    </span>
                  </label>
                  {!reviewed && (
                    <p className="mt-3 text-label-base text-ink-muted leading-snug">
                      Copying unlocks once you&apos;ve reviewed it. If a check fails,
                      go back and revise — or send nothing.
                    </p>
                  )}
                </div>

                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={copyReply}
                    disabled={!reviewed}
                    className="btn-press w-full rounded-xl bg-ink text-cream px-6 py-3.5 text-body-sm font-medium shadow-xl shadow-ink/15 hover:shadow-2xl transition-[box-shadow,transform] duration-300 min-h-[44px] disabled:opacity-40 disabled:shadow-none disabled:cursor-not-allowed"
                  >
                    {copied ? "Copied — nothing is sent" : "Copy as text"}
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    disabled={!reviewed}
                    className="w-full rounded-xl border border-ink/15 text-ink px-6 py-3.5 text-body-sm font-medium hover:bg-white transition-colors min-h-[44px] disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Print / Save PDF
                  </button>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="text-label-base uppercase tracking-widest font-medium text-ink-muted hover:text-ink transition-colors min-h-[44px]"
                    >
                      ← Keep editing
                    </button>
                    <button
                      type="button"
                      onClick={startOver}
                      className="text-label-base text-ink-muted hover:text-ink transition-colors min-h-[44px]"
                    >
                      Start over
                    </button>
                  </div>
                </div>

                {copyFailed && (
                  <div className="rounded-xl border border-warm/40 bg-warm-soft p-4">
                    <p className="text-body-xs text-ink mb-2">
                      Copy didn&apos;t work — select the text yourself:
                    </p>
                    <textarea
                      readOnly
                      aria-label="Reply text to copy manually"
                      value={ideaText(draft)}
                      rows={10}
                      onFocus={(e) => e.currentTarget.select()}
                      className="w-full rounded-lg border border-cream-dark bg-white px-3 py-2 font-mono text-label-base text-ink resize-y"
                    />
                  </div>
                )}

                <p className="text-label-base text-ink-muted leading-snug">
                  This draft stays in this tab. Copy it before you leave. Nothing is sent.
                </p>
              </aside>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
