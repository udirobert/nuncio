"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { IdeaPaper } from "@/components/idea-paper";
import { WALK_EXAMPLE } from "@/lib/idea";
import { APP_ROUTES } from "@/lib/navigation";

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * The default landing hero: the pitch on the left, the artefact's front page
 * on the right. The sheet is the studio's own IdeaPaper in cover form — a
 * tease of the fictional walkable-city dispatch — rotated with an offset
 * paper shadow, a landing-only flourish the studio preview doesn't share.
 */
export function IdeaHero() {
  const reducedMotion = useReducedMotion();
  const rise = (delay: number) => ({
    initial: reducedMotion ? false : { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: reducedMotion ? { duration: 0 } : { delay, duration: 0.7, ease: EASE },
  });

  return (
    <section className="relative overflow-hidden px-6 pt-28 pb-12 lg:pb-14">
      {/* soft atmospheric paper */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(60% 55% at 68% 30%, rgba(196,112,75,0.08) 0%, rgba(250,249,246,0) 60%), radial-gradient(50% 50% at 20% 75%, rgba(74,58,255,0.05) 0%, rgba(250,249,246,0) 60%)",
        }}
      />
      <div className="relative max-w-[1160px] mx-auto grid grid-cols-1 lg:grid-cols-[46fr_54fr] gap-9 lg:gap-14 items-center">
        <div>
          <motion.p
            {...rise(0.05)}
            className="text-label-sm uppercase tracking-widest text-ink-muted font-medium mb-5"
          >
            Idea studio · write back to what you read
          </motion.p>
          <motion.h1
            {...rise(0.12)}
            className="font-display text-[2.9rem] md:text-6xl lg:text-[4.35rem] tracking-[-0.02em] leading-[0.98] mb-6 text-balance"
          >
            Show someone{" "}
            <br className="hidden lg:block" />
            what their thinking{" "}
            <span className="text-accent">inspired.</span>
          </motion.h1>
          <motion.p
            {...rise(0.2)}
            className="text-ink-muted text-body-sm leading-relaxed max-w-[420px] mb-7"
          >
            Start with a passage that stayed with you. Add your take, then shape
            it into a personal note or an illustrated dispatch.
          </motion.p>
          <motion.div {...rise(0.28)} className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={APP_ROUTES.idea}
                className="btn-press inline-flex items-center gap-2 rounded-xl bg-ink text-cream px-6 py-3.5 text-body-sm font-medium shadow-xl shadow-ink/15 hover:shadow-2xl hover:-translate-y-0.5 transition-[box-shadow,transform] duration-300 min-h-[44px]"
              >
                Start with an idea
                <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M3 8h10M9 4l4 4-4 4" />
                </svg>
              </Link>
              <Link
                href={`${APP_ROUTES.idea}?example=walk`}
                className="btn-press inline-flex items-center rounded-xl border border-ink/15 text-ink px-6 py-3.5 text-body-sm font-medium hover:bg-white transition-colors min-h-[44px]"
              >
                Try the example →
              </Link>
            </div>
            <p className="text-label-base text-ink-muted">
              No account, no credits — the draft stays in your tab.
            </p>
          </motion.div>
        </div>

        {/* The artefact is the pitch. Same component the studio renders. */}
        <motion.div {...rise(0.22)} className="lg:pl-2">
          <div className="rotate-[1.3deg]">
            <IdeaPaper
              draft={WALK_EXAMPLE}
              art="city"
              cover
              className="rounded-sm [box-shadow:14px_16px_0_0_rgba(26,26,26,0.05)]"
            />
          </div>
        </motion.div>
      </div>
    </section>
  );
}
