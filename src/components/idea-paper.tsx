import Image from "next/image";
import type { IdeaDraft } from "@/lib/idea";
import { sourceHref } from "@/lib/idea";

/**
 * The idea paper — the one visual object the landing hero, the studio preview,
 * the recipient view and the print stylesheet all share. It renders exactly
 * the fields the sender wrote: the quoted passage stays attributed and
 * verbatim, the sender's take stays in their voice, and disclosures travel
 * with the format that needs them.
 *
 * `cover` renders only the front page — masthead, headline, artwork, kicker
 * and the sender's question — for the landing, where the artefact is a tease
 * rather than the piece itself.
 */

export type IdeaArt = "city" | "hills" | { src: string; alt: string };

function SourceLine({ draft, className = "" }: { draft: IdeaDraft; className?: string }) {
  const href = sourceHref(draft.source);
  const source = draft.source.trim();
  return (
    <p className={`font-mono text-label-base text-ink-muted ${className}`}>
      — {draft.author.trim() || "the author"}
      {source && (
        <>
          {", "}
          {href ? (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="underline decoration-ink-faint/50 underline-offset-2 hover:text-accent break-all"
            >
              {source}
            </a>
          ) : (
            <span className="italic">{source}</span>
          )}
        </>
      )}
    </p>
  );
}

function Passage({ draft, large = false }: { draft: IdeaDraft; large?: boolean }) {
  return (
    <figure className="min-w-0">
      <blockquote
        className={`font-display leading-snug text-ink border-l-2 border-accent/60 pl-4 whitespace-pre-wrap [overflow-wrap:anywhere] ${
          large ? "text-xl md:text-2xl" : "text-lg"
        }`}
      >
        “{draft.passage.trim()}”
      </blockquote>
      <figcaption className="mt-2 pl-4">
        <SourceLine draft={draft} />
      </figcaption>
    </figure>
  );
}

function ReplyInvite({ question }: { question: string }) {
  return (
    <div className="border-t border-cream-dark pt-4">
      {question.trim() && (
        <p className="font-display text-lg leading-snug text-ink [overflow-wrap:anywhere]">
          {question.trim()}
        </p>
      )}
      <p className="mt-2 text-body-xs text-ink-muted leading-relaxed">
        Reply here if you&apos;d like — corrections and disagreements welcome.
      </p>
    </div>
  );
}

/**
 * An imagined street after the last traffic count — a mid-century travel
 * print: flat colour, stepping facades, one warm sun, a zebra crossing and
 * strolling figures with long shadows.
 */
function CityArt() {
  const heights = [15, 54, 39, 93, 126];
  return (
    <svg
      viewBox="0 0 720 270"
      role="img"
      aria-label="A mid-century travel-print illustration of a city street at sunrise: solid buildings step down each side of a road where two figures stroll over a zebra crossing"
      className="block w-full h-auto"
    >
      <rect width="720" height="270" fill="var(--color-accent-soft)" />
      <circle cx="427" cy="102" r="75" fill="var(--color-warm)" />
      {/* birds */}
      <g fill="none" stroke="var(--color-ink)" strokeWidth="2" strokeLinecap="round">
        <path d="M150 52 q7 -7 14 0 q7 -7 14 0" />
        <path d="M196 36 q5 -5 10 0 q5 -5 10 0" />
      </g>
      {/* distant skyline band */}
      <path d="M0 155 L206 123 272 137 333 109 400 133 501 100 720 129 V200 H0Z" fill="var(--color-cream)" />
      {/* buildings stepping down each side — mirrored pair */}
      {[-1, 1].map((side) => (
        <g key={side} transform={side === 1 ? "translate(720,0) scale(-1,1)" : undefined}>
          {[4, 3, 2, 1, 0].map((i) => {
            const x = i * 66 - 10;
            const y = heights[i] + (side === 1 ? 16 : 0);
            const h = 210 - y;
            return (
              <g key={i} transform={`translate(${x} ${y})`}>
                <rect width="76" height={h} fill={i % 2 ? "var(--color-accent)" : "var(--color-cream)"} />
                <path d={`M76 0l25 14V${h}H76Z`} fill="var(--color-ink)" />
                {Array.from({ length: Math.max(0, Math.floor((178 - y) / 28)) }, (_, j) => (
                  <g key={j}>
                    {[10, 32, 54].map((k) => (
                      <rect
                        key={k}
                        x={k}
                        y={j * 28 + 10}
                        width="11"
                        height="17"
                        fill={i % 2 ? "var(--color-cream)" : "var(--color-ink)"}
                      />
                    ))}
                  </g>
                ))}
                {/* striped awning on the nearest buildings */}
                {i >= 3 && (
                  <g>
                    <path d={`M0 ${h - 26} h76 l25 14 h-25 z`} fill="var(--color-warm)" />
                    {[12, 30, 48].map((k) => (
                      <path key={k} d={`M${k} ${h - 26} v10`} stroke="var(--color-cream)" strokeWidth="6" />
                    ))}
                  </g>
                )}
              </g>
            );
          })}
        </g>
      ))}
      {/* street and road */}
      <path d="M0 196H720V270H0Z" fill="var(--color-accent)" />
      <path d="M355 196h18L636 270H75Z" fill="var(--color-cream)" />
      {/* zebra crossing — ink bands widening toward the viewer */}
      <g fill="var(--color-ink)">
        {[0, 1, 2, 3, 4].map((j) => {
          const y = 204 + j * 13;
          const w = 46 + j * 22;
          return <path key={j} d={`M${364 - w} ${y}h${w * 2}l14 7H${364 - w + 14}Z`} />;
        })}
      </g>
      {/* umbrella trees flanking the foreground */}
      <g>
        <rect x="86" y="172" width="7" height="98" fill="var(--color-ink)" />
        <ellipse cx="90" cy="150" rx="58" ry="30" fill="var(--color-ink)" />
        <path d="M40 148 a58 30 0 0 1 40 -24" fill="none" stroke="var(--color-accent)" strokeWidth="4" strokeLinecap="round" />
      </g>
      <g transform="translate(720,0) scale(-1,1)">
        <rect x="62" y="186" width="6" height="84" fill="var(--color-ink)" />
        <ellipse cx="65" cy="168" rx="46" ry="24" fill="var(--color-ink)" />
        <path d="M26 166 a46 24 0 0 1 32 -19" fill="none" stroke="var(--color-warm)" strokeWidth="4" strokeLinecap="round" />
      </g>
      {/* strolling figures with long shadows */}
      <g>
        <path d="M318 244 l26 12 8 -4 -24 -13 Z" fill="var(--color-ink)" opacity="0.25" />
        <g fill="var(--color-ink)">
          <circle cx="318" cy="209" r="6" />
          <path d="M311 216 c-4 10 -4 20 0 28 l5 0 2 -12 2 12 6 0 c4 -9 4 -19 1 -28 q-8 -5 -16 0 Z" />
        </g>
      </g>
      <g>
        <path d="M392 250 l30 13 9 -4 -27 -14 Z" fill="var(--color-ink)" opacity="0.25" />
        <g fill="var(--color-warm)">
          <circle cx="394" cy="213" r="6" />
          <path d="M387 220 c-4 11 -4 21 0 30 l5 0 2 -13 2 13 6 0 c4 -10 5 -20 1 -30 q-8 -5 -16 0 Z" />
        </g>
        {/* held hand between them */}
        <path d="M327 226 q22 10 55 2" fill="none" stroke="var(--color-ink)" strokeWidth="3" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/**
 * The generic dispatch illustration — a cut-paper horizon with a warm sky
 * disk and ink hatching. Used for any topic that isn't the walkable-city
 * example, so no one else's headline wears the city artwork.
 */
function HillsArt() {
  return (
    <svg
      viewBox="0 0 720 260"
      role="img"
      aria-label="An ink illustration of a low sun over layered hills"
      className="block w-full h-auto"
    >
      <rect x="0" y="0" width="720" height="260" fill="#FAF9F6" />
      {/* warm sky disk */}
      <circle cx="360" cy="120" r="64" fill="#C4704B" opacity="0.8" />
      <circle cx="360" cy="120" r="84" fill="none" stroke="#C4704B" strokeWidth="1" opacity="0.35" strokeDasharray="2 6" />
      {/* far hill */}
      <path d="M0 168 Q120 128 240 158 Q360 188 480 156 Q600 128 720 164 V260 H0 Z" fill="#E8E5FF" opacity="0.7" />
      <path d="M0 168 Q120 128 240 158 Q360 188 480 156 Q600 128 720 164" fill="none" stroke="#1A1A1A" strokeWidth="1.2" />
      {/* mid hill with hatching */}
      <path d="M0 208 Q160 168 330 200 Q500 232 720 190 V260 H0 Z" fill="#4A3AFF" opacity="0.14" />
      <path d="M0 208 Q160 168 330 200 Q500 232 720 190" fill="none" stroke="#1A1A1A" strokeWidth="1.4" />
      <g stroke="#1A1A1A" strokeWidth="0.7" opacity="0.3">
        <path d="M60 226 l26 -8 M120 232 l30 -9 M200 226 l28 -8 M420 226 l30 -9 M520 220 l28 -8 M620 212 l30 -9" />
      </g>
      {/* near hill */}
      <path d="M0 244 Q200 216 420 240 Q580 258 720 232 V260 H0 Z" fill="#1A1A1A" opacity="0.08" />
      <path d="M0 244 Q200 216 420 240 Q580 258 720 232" fill="none" stroke="#1A1A1A" strokeWidth="1.6" />
      {/* a walking figure on the near ridge */}
      <g stroke="#1A1A1A" strokeWidth="1.6" fill="none" strokeLinecap="round">
        <circle cx="300" cy="216" r="4.5" />
        <path d="M300 221 v13 m0 0 l-7 11 m7 -11 l7 10 m-8 -21 l-9 6 m9 -3 l10 5" />
      </g>
      <circle cx="300" cy="216" r="4.5" fill="#4A3AFF" stroke="none" opacity="0.9" />
    </svg>
  );
}

export function IdeaIllustration({ art }: { art: IdeaArt }) {
  if (typeof art === "object") {
    return (
      <figure>
        {/* eslint-disable-next-line @next/next/no-img-element -- local unoptimized artwork, never uploaded */}
        <img src={art.src} alt={art.alt} className="block w-full max-h-[22rem] object-contain" />
        <figcaption className="mt-2 font-mono text-label-base text-ink-muted">
          AI illustration · imagined scene
        </figcaption>
      </figure>
    );
  }
  return art === "city" ? <CityArt /> : <HillsArt />;
}

/** The in-character byline — Gabriel illustrates the dispatch, never speaks it. */
function PresenterByline() {
  return (
    <div className="mt-3 flex items-center gap-3">
      <span className="relative block h-10 w-10 shrink-0 overflow-hidden rounded-full border border-cream-dark">
        <Image
          src="/representative.webp"
          alt=""
          width={40}
          height={40}
          className="h-full w-full object-cover"
        />
      </span>
      <p className="text-body-xs text-ink leading-snug">
        By <span className="font-medium">Gabriel</span> · fictional AI newsreader
        <span className="block text-label-base text-ink-muted">
          Illustrated role only. Not the sender or an endorsement.
        </span>
      </p>
    </div>
  );
}

function Masthead() {
  return (
    <header className="border-y-[3px] border-double border-ink/70 py-2 flex items-baseline justify-between gap-3">
      <span className="font-mono text-label-sm uppercase tracking-[0.28em] text-ink">
        Future dispatch
      </span>
      <span className="font-mono text-label-sm uppercase tracking-widest text-ink-muted shrink-0">
        Fiction · 2030
      </span>
    </header>
  );
}

/** The landing cover — front page only: masthead, headline, art, kicker, question. */
function DispatchCover({ draft, art }: { draft: IdeaDraft; art: IdeaArt }) {
  return (
    <article className="bg-white">
      <Masthead />
      <h3 className="font-display text-3xl md:text-4xl leading-[1.02] tracking-[-0.01em] text-ink mt-4 [overflow-wrap:anywhere]">
        {draft.headline.trim() || "Untitled dispatch"}
      </h3>
      {draft.presenter && <PresenterByline />}
      <div className="mt-4 border border-cream-dark">
        <IdeaIllustration art={art} />
      </div>
      <p className="mt-3 font-mono text-label-base text-ink-muted break-words">
        Inspired by {draft.author.trim() || "the author"} · {draft.source.trim()}
      </p>
      {draft.question.trim() && (
        <p className="mt-3 font-display text-lg leading-snug text-ink [overflow-wrap:anywhere]">
          {draft.question.trim()}
        </p>
      )}
    </article>
  );
}

function DispatchPaper({ draft, art }: { draft: IdeaDraft; art: IdeaArt }) {
  return (
    <article className="bg-white">
      <Masthead />
      <h3 className="font-display text-3xl md:text-4xl leading-[1.02] tracking-[-0.01em] text-ink mt-4 [overflow-wrap:anywhere]">
        {draft.headline.trim() || "Untitled dispatch"}
      </h3>
      {draft.presenter && <PresenterByline />}

      <div className="mt-4 border border-cream-dark">
        <IdeaIllustration art={art} />
      </div>

      <div className="mt-5 space-y-5">
        <div>
          <p className="font-mono text-label-sm uppercase tracking-widest text-ink-muted mb-2">
            What you wrote
          </p>
          <Passage draft={draft} />
        </div>
        <div>
          <p className="font-mono text-label-sm uppercase tracking-widest text-ink-muted mb-2">
            My take
          </p>
          <p className="text-body-sm text-ink leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">
            {draft.take.trim()}
          </p>
        </div>
        <ReplyInvite question={draft.question} />
        <p className="text-body-sm text-ink font-display [overflow-wrap:anywhere]">
          {draft.sender.trim() || "—"}
        </p>
      </div>
    </article>
  );
}

function NotePaper({ draft }: { draft: IdeaDraft }) {
  return (
    <article className="bg-white">
      <p className="font-mono text-label-sm uppercase tracking-widest text-ink-muted mb-4">
        A personal note
      </p>
      <p className="font-display text-xl text-ink [overflow-wrap:anywhere]">
        Dear {draft.author.trim() || "there"},
      </p>
      <div className="mt-4">
        <Passage draft={draft} />
      </div>
      <p className="mt-4 text-body-sm text-ink leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">
        {draft.take.trim()}
      </p>
      <div className="mt-5">
        <ReplyInvite question={draft.question} />
      </div>
      <p className="mt-4 text-body-sm text-ink font-display [overflow-wrap:anywhere]">
        {draft.sender.trim() || "—"}
      </p>
    </article>
  );
}

function CounterpointPaper({ draft }: { draft: IdeaDraft }) {
  return (
    <article className="bg-white">
      <header className="border-b border-cream-dark pb-3">
        <p className="font-mono text-label-sm uppercase tracking-[0.24em] text-ink">
          A different reading
        </p>
        <p className="mt-1 text-label-base text-ink-muted">
          Two voices, kept separate — the author&apos;s words, then mine.
        </p>
      </header>
      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="rounded-lg border border-cream-dark bg-cream-soft p-4 min-w-0">
          <p className="font-mono text-label-sm uppercase tracking-widest text-ink-muted mb-2">
            From the source
          </p>
          <Passage draft={draft} />
        </section>
        <section className="rounded-lg border border-accent/25 bg-accent-soft/40 p-4 min-w-0">
          <p className="font-mono text-label-sm uppercase tracking-widest text-accent mb-2">
            A different reading
          </p>
          <p className="text-body-sm text-ink leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">
            {draft.take.trim()}
          </p>
        </section>
      </div>
      <div className="mt-5">
        <ReplyInvite question={draft.question} />
      </div>
      <p className="mt-4 text-body-sm text-ink font-display [overflow-wrap:anywhere]">
        {draft.sender.trim() || "—"}
      </p>
    </article>
  );
}

/**
 * The sheet itself. `idea-paper` is the print hook — the stylesheet prints
 * only this element. Rotation/shadow live on the wrapper so the studio can
 * present the same sheet flat.
 */
export function IdeaPaper({
  draft,
  art = "hills",
  cover = false,
  className = "",
}: {
  draft: IdeaDraft;
  art?: IdeaArt;
  /** Front page only — masthead, headline, art, kicker, question. */
  cover?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`idea-paper bg-white border border-cream-dark p-5 md:p-7 min-w-0 [overflow-wrap:anywhere] ${className}`}
    >
      {cover && draft.format === "dispatch" ? (
        <DispatchCover draft={draft} art={art} />
      ) : draft.format === "dispatch" ? (
        <DispatchPaper draft={draft} art={art} />
      ) : draft.format === "note" ? (
        <NotePaper draft={draft} />
      ) : (
        <CounterpointPaper draft={draft} />
      )}
    </div>
  );
}
