"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState, useEffect } from "react";
import { Header } from "@/components/header";
import { AmbientCanvas } from "@/components/landing/ambient-canvas";
import { CardWall } from "@/components/landing/card-wall";
import { LottieIcon } from "@/components/lottie-icon";
import { HowItWorks } from "@/components/landing/how-it-works";
import { IdeaHero } from "@/components/landing/idea-hero";
import { ShowcaseStrip } from "@/components/landing/showcase-strip";
import { VideoProof } from "@/components/landing/video-proof";
import { RepresentativeScene, SCENE_DISCLOSURE } from "@/components/landing/representative-scene";
import { DESKTOP_QUERY, useMediaQuery } from "@/lib/use-media-query";
import { SHOWCASE_RECIPIENTS, splitShowcase } from "@/lib/showcase";
import { WALK_EXAMPLE } from "@/lib/idea";
import { APP_ROUTES } from "@/lib/navigation";
import { trackViralLanding } from "@/lib/analytics";
import { rememberViralRef } from "@/lib/viral-ref-client";

const RECONNECT_FLOW: { id: string; label: string; desc: string }[] = [
  { id: "friend", label: "Pick the friend", desc: "Start with someone you actually want to hear from again." },
  { id: "memory", label: "Add your memory", desc: "Share one real detail only you would say. AI does the rest, but it never sends without you." },
  { id: "review", label: "Review before sending", desc: "Read the script, hear it in your voice, and send only when it sounds like you." },
];

export default function HomeClient() {
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const [activeStep, setActiveStep] = useState(0);
  const { left, right } = splitShowcase(SHOWCASE_RECIPIENTS);
  const [mode, setMode] = useState<"outreach" | "reconnect">("outreach");

  const [detailsOpen, setDetailsOpen] = useState(false);

  useEffect(() => {
    if (!detailsOpen) return;
    const t = setTimeout(() => setActiveStep((s) => (s + 1) % RECONNECT_FLOW.length), 2600);
    return () => clearTimeout(t);
  }, [detailsOpen, activeStep]);

  // Recipient → sender viral loop (STRATEGY S6): capture the share-page ref once.
  // Also detect ?mode=reconnect for a soft consumer experiment without changing the default.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref");
    const modeParam = params.get("mode") === "reconnect" ? "reconnect" : "outreach";
    if (ref) {
      trackViralLanding({ ref, mode: modeParam });
      rememberViralRef(ref);
    }
    // Sync external URL state into React state for the landing-page experiment.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (params.get("mode") === "reconnect") setMode("reconnect");
  }, []);

  return (
    <>
      <Header minimal={mode === "reconnect"} />

      <AnimatePresence mode="wait">
        <motion.div
          key="input"
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.3 }}
          className="flex-1 flex flex-col"
        >
          {mode === "reconnect" ? (
            <section className="relative overflow-hidden">
              <AmbientCanvas />
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    "radial-gradient(circle at 50% 35%, rgba(255,255,255,0.7) 0%, rgba(250,249,246,0) 55%)",
                }}
              />

              {/* Drifting recipient card walls — desktop only, ambient depth */}
              <motion.aside
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.4, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                className="hidden lg:block absolute inset-y-0 left-0 px-4 py-12 overflow-hidden"
                style={{ width: "calc((100% - 640px) / 2)" }}
              >
                <CardWall items={left} direction="up" durationSec={75} />
              </motion.aside>
              <motion.aside
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.4, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                className="hidden lg:block absolute inset-y-0 right-0 px-4 py-12 overflow-hidden"
                style={{ width: "calc((100% - 640px) / 2)" }}
              >
                <CardWall items={right} direction="down" durationSec={65} />
              </motion.aside>

              <div className="relative mx-auto flex w-full max-w-[640px] items-start justify-center pt-16 lg:pt-20 pb-12 lg:pb-16 px-6">
                <div className="w-full max-w-[540px]">
                  <div className="mb-8 lg:mb-10">
                    <motion.h1
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.1, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                      className="font-display text-4xl md:text-5xl lg:text-6xl tracking-tight leading-[0.95] mb-3"
                    >
                      Send a video
                      <br />
                      <span className="text-ink-light">to someone you miss.</span>
                    </motion.h1>
                    <motion.p
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.2, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                      className="text-ink-muted text-body-sm leading-relaxed max-w-[380px]"
                    >
                      Paste their public profile, add a memory only you would share, and we&apos;ll help you turn it into a short, warm video. You review every word before it sends.
                    </motion.p>
                  </div>
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.5 }}
                  >
                    <Link
                      href="/studio?mode=reconnect"
                      className="btn-press w-full rounded-2xl px-6 py-4 text-body-sm font-medium bg-ink text-cream shadow-xl shadow-ink/15 hover:shadow-2xl hover:shadow-ink/20 hover:-translate-y-0.5 transition-[box-shadow,transform] duration-300 flex items-center justify-center gap-2"
                    >
                      Create a reconnection card
                      <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <path d="M3 8h10M9 4l4 4-4 4" />
                      </svg>
                    </Link>
                    <p className="text-center text-label-base text-ink-faint mt-3">
                      AI-assisted, but you approve every word
                    </p>
                  </motion.div>

                  {/* Account flow — collapsible on mobile to reduce scroll length */}
                  <details
                    open={detailsOpen}
                    onToggle={(e) => setDetailsOpen(e.currentTarget.open)}
                    className="mt-10 sm:mt-10 group"
                  >
                    <summary className="flex items-center gap-2 cursor-pointer list-none text-label-base text-ink-muted hover:text-ink transition-colors">
                      <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 transition-transform group-open:rotate-90" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <path d="M6 4l4 4-4 4" />
                      </svg>
                      How it works
                    </summary>
                    <div className="mt-3 space-y-2">
                      {RECONNECT_FLOW.map((step, i) => {
                        const active = activeStep === i;
                        const complete = activeStep > i;
                        return (
                          <div
                            key={step.id}
                            className={`flex items-center gap-3 rounded-xl border px-4 py-3 transition-[background-color,border-color,opacity,box-shadow] duration-700 ${
                              active
                                ? "border-accent/20 bg-accent-soft shadow-sm"
                                : complete
                                  ? "border-cream-dark bg-cream-soft"
                                  : "border-cream-dark bg-white opacity-40"
                            }`}
                          >
                            <div className="flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-label-sm font-mono transition-colors duration-700">
                              {complete ? (
                                <LottieIcon name="success-check" className="w-4 h-4" loop={false} autoplay={true} />
                              ) : active ? (
                                <LottieIcon name="spinner" className="w-4 h-4" />
                              ) : (
                                <span className="text-ink-faint">{i + 1}</span>
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className={`text-body-xs font-medium transition-colors ${
                                  active ? "text-accent" : complete ? "text-ink" : "text-ink-muted"
                                }`}>
                                  {step.label}
                                </span>
                              </div>
                              <p className={`text-label-base mt-px transition-colors ${
                                active || complete ? "text-ink-muted" : "text-ink-faint"
                              }`}>
                                {step.desc}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </details>
                </div>
              </div>
            </section>
          ) : (
            <>
              <IdeaHero />

              {/* Three short moves, told in the example's own words. */}
              <section className="px-6 pb-14">
                <div className="max-w-[1160px] mx-auto border-t border-cream-dark/60 pt-8 grid grid-cols-1 sm:grid-cols-3 gap-6">
                  {[
                    { n: "1", label: "Source", excerpt: `“${WALK_EXAMPLE.passage}” — ${WALK_EXAMPLE.author}` },
                    { n: "2", label: "Your take", excerpt: `“${WALK_EXAMPLE.take}”` },
                    { n: "3", label: "The question", excerpt: `“${WALK_EXAMPLE.question}”` },
                  ].map((s) => (
                    <div key={s.n} className="min-w-0">
                      <p className="text-label-sm uppercase tracking-widest text-ink-muted font-medium mb-2">
                        <span className="font-display text-lg text-accent normal-case tracking-normal mr-1.5">{s.n}</span>
                        {s.label}
                      </p>
                      <p className="text-body-xs text-ink-muted leading-relaxed italic break-words">
                        {s.excerpt}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}

          {/* The optional live-link path — deliberately separate from writing back.
              Hidden in reconnect mode, which has its own flow. */}
          {mode !== "reconnect" && (
            <>
              <section id="prospect-experience" className="px-6 py-14 lg:py-20 border-t border-cream-dark/60 scroll-mt-20">
                <div className="max-w-[1160px] mx-auto grid grid-cols-1 lg:grid-cols-[46fr_54fr] gap-10 lg:gap-14 items-center">
                  <div>
                    <p className="text-label-sm uppercase tracking-widest text-ink-muted font-medium mb-4">
                      Optional
                    </p>
                    <h2 className="font-display text-3xl md:text-4xl lg:text-5xl tracking-[-0.02em] leading-[1] mb-5">
                      Want to take live questions?
                    </h2>
                    <p className="text-body-sm text-ink-muted leading-relaxed max-w-[440px] mb-4">
                      A disclosed AI representative can answer from your playbook on a
                      link you share — and hand the conversation to you when it
                      matters. It opens the door; it isn&apos;t the relationship.
                    </p>
                    <p className="text-label-base text-ink-muted leading-snug max-w-[440px] mb-6">
                      {SCENE_DISCLOSURE}
                    </p>
                    <div className="flex flex-wrap gap-3">
                      <Link
                        href={APP_ROUTES.representative}
                        className="btn-press rounded-xl border border-ink/15 text-ink px-6 py-3.5 text-body-sm font-medium hover:bg-white transition-colors min-h-[44px] inline-flex items-center"
                      >
                        Set up your representative
                      </Link>
                      <Link
                        href={APP_ROUTES.create}
                        className="inline-flex items-center min-h-[44px] text-label-base uppercase tracking-widest font-medium text-accent hover:text-accent/80 transition-colors"
                      >
                        Open video studio →
                      </Link>
                    </div>
                  </div>
                  {/* One mount only — two would double the video requests. */}
                  <div>{isDesktop ? <RepresentativeScene /> : <RepresentativeScene compact />}</div>
                </div>
              </section>

              {/* Prior material stays reachable, off the main path. The scoped
                  .idea-examples rule in globals.css overrides the scroll-reveal
                  initial state so the contents are visible when opened after
                  client-side navigation. */}
              <details className="idea-examples group border-t border-cream-dark/60">
                <summary className="px-6 py-5 cursor-pointer list-none flex items-center justify-center gap-2 text-label-sm uppercase tracking-widest text-ink-muted font-medium hover:text-ink transition-colors">
                  <svg
                    viewBox="0 0 16 16"
                    aria-hidden
                    className="w-3.5 h-3.5 transition-transform group-open:rotate-90"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  >
                    <path d="M6 4l4 4-4 4" />
                  </svg>
                  A recorded video and worked examples
                </summary>
                <VideoProof />
                <ShowcaseStrip items={SHOWCASE_RECIPIENTS} />
                <HowItWorks />
              </details>
            </>
          )}

          <section className="px-6 py-16 text-center">
            <h2 className="font-display text-3xl md:text-4xl tracking-tight mb-4">
              {mode === "reconnect" ? "Send a reconnection card" : "Start with an idea"}
            </h2>
            <p className="text-body-sm text-ink-muted mb-6">
              {mode === "reconnect"
                ? "AI-assisted, but you approve every word."
                : "A passage, your take, a question worth answering. Nothing sends itself."}
            </p>
            <Link
              href={mode === "reconnect" ? "/studio?mode=reconnect" : APP_ROUTES.idea}
              className="btn-press inline-flex items-center gap-2 rounded-xl bg-ink text-cream px-6 py-3.5 text-body-sm font-medium shadow-xl shadow-ink/15 hover:shadow-2xl hover:-translate-y-0.5 transition-[box-shadow,transform] duration-300 min-h-[44px]"
            >
              {mode === "reconnect" ? "Create a reconnection card" : "Start with an idea"}
              <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M3 8h10M9 4l4 4-4 4" />
              </svg>
            </Link>
          </section>
        </motion.div>
      </AnimatePresence>
    </>
  );
}
