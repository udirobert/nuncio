/**
 * The idea-studio draft — the single shared model behind the live preview, the
 * recipient view and the plain-text export.
 *
 * Everything here is user-authored or user-supplied. The studio never invents
 * a passage, a take or a headline, and nothing leaves the tab: there is no
 * persistence, no send and no public link. `ideaText` is the clipboard version
 * of exactly what the recipient would see — same fields, same disclosures,
 * nothing dormant smuggled in.
 */

export type IdeaFormat = "note" | "dispatch" | "counterpoint";

export interface IdeaDraft {
  /** Who wrote the source. */
  author: string;
  /** A URL or a titled citation for the source. Never fetched. */
  source: string;
  /** The author's words, quoted verbatim. */
  passage: string;
  /** The sender's own observation — what they tried, questioned or noticed. */
  take: string;
  /** How the sender signs off. */
  sender: string;
  /** Dispatch only: the sender's imagined headline. */
  headline: string;
  /** The follow-up question the sender leaves with the author. */
  question: string;
  format: IdeaFormat;
  /** Dispatch only: include Gabriel, the disclosed fictional newsreader. */
  presenter: boolean;
}

/**
 * The worked example used on the landing page and offered inside the studio.
 * Entirely fictional — Maya Chen and her essay do not exist, and the label
 * says so wherever the example appears, including inside copied text.
 */
export const WALK_EXAMPLE: IdeaDraft = {
  author: "Maya Chen",
  source: "A walkable city (fictional essay)",
  passage:
    "Measure a street by how many errands someone can run on foot, not how many cars pass through it.",
  take:
    "I mapped a ten-minute walk from our front door. The library was close enough, but crossing six lanes took longer than walking there.",
  sender: "Sam",
  headline: "The day we stopped counting cars",
  question: "Would you count the minutes spent waiting to cross?",
  format: "dispatch",
  presenter: false,
};

/**
 * Sender-directed illustration for the dispatch format — a private prompt
 * the sender may paste into their own image tool (e.g. Fuser). It contains
 * only the scene they describe plus a fixed art direction; the draft's
 * quote, headline, source, author, sender and take are never folded in.
 */
export const SCENE_DIRECTIONS = {
  future: {
    label: "Imagined future",
    direction:
      "Show one everyday consequence of this change in 2030. Frame the setting at street level and let a small human action reveal what changed.",
  },
  metaphor: {
    label: "Visual metaphor",
    direction:
      "Make the central tension visible through one surprising physical object. Use strong silhouettes and leave space around it.",
  },
  contrast: {
    label: "Before and after",
    direction:
      "Show the same place twice from an identical viewpoint. Change just one detail across the two halves to reveal the contrast.",
  },
} as const;

export type SceneDirection = keyof typeof SCENE_DIRECTIONS;

export function sceneBrief(scene: string, direction: SceneDirection): string {
  if (!scene.trim()) return "";
  return [
    scene.trim(),
    SCENE_DIRECTIONS[direction].direction,
    "Wide 21:9 editorial illustration for a fictional dispatch. Screen print on warm ivory paper, ink shadows, cobalt and terracotta accents. No lettering, logos, portraits or identifiable people.",
  ].join("\n\n");
}

/**
 * A source is only linkable when it is a plain absolute http(s) URL with a
 * hostname — never a credential-bearing, malformed or non-web scheme, so a
 * citation can never be rendered as a clickable trap.
 */
export function sourceHref(source: string): string | null {
  const trimmed = source.trim();
  // Strict: must open with http(s):// and a real first host character — no
  // spaces or backslashes anywhere, so "https://exa mple.com" never links.
  if (!/^https?:\/\/[^/\s\\]/i.test(trimmed)) return null;
  if (/\s/.test(trimmed) || trimmed.includes("\\")) return null;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (!url.hostname) return null;
  if (url.username || url.password) return null;
  return url.toString();
}

/**
 * Does the source read like a URL at all? Catches malformed schemes
 * (`https:example.com`), protocol-relative hosts (`//host`) and non-web
 * schemes (`javascript:`, `mailto:`) so they can be rejected inline — while
 * leaving citations that merely contain a colon followed by a space
 * ("Chapter 3: Notes") alone.
 */
export function sourceLooksLikeUrl(source: string): boolean {
  const t = source.trim();
  return (
    /^[a-z][a-z0-9+.-]*:[^\s:]/i.test(t) ||   // scheme:anything — https:x, javascript:x, mailto:x
    /^\/\/\S/.test(t) ||                     // //host
    /^[\w-]+\.[\w.-]+\//.test(t) ||          // host/path
    /^[\w-]+\.[a-z]{2,}$/i.test(t)           // bare host
  );
}

/** Attribution line shared by every format. */
function sourceLine(draft: IdeaDraft): string {
  const author = draft.author.trim() || "the author";
  const source = draft.source.trim();
  return source ? `— ${author}, ${source}` : `— ${author}`;
}

/**
 * The plain-text version of the reply. It mirrors the visible piece exactly:
 * the quoted passage is attributed, the sender's take is their own, fiction
 * and performer are disclosed when — and only when — the dispatch format uses
 * them, and every version ends with an invitation to reply directly.
 */
export function ideaText(draft: IdeaDraft): string {
  const author = draft.author.trim() || "the author";
  const sender = draft.sender.trim() || "—";
  const passage = draft.passage.trim();
  const take = draft.take.trim();
  const question = draft.question.trim();
  const quoted = `“${passage}”\n${sourceLine(draft)}`;
  const reply = question
    ? `${question}\n\nReply here if you'd like — corrections and disagreements welcome.`
    : "Reply here if you'd like — corrections and disagreements welcome.";

  if (draft.format === "dispatch") {
    const parts = [
      "FUTURE DISPATCH · FICTION · 2030",
      "",
      draft.headline.trim() || "Untitled dispatch",
    ];
    if (draft.presenter) {
      parts.push(
        "",
        "By Gabriel · fictional AI newsreader — illustrated role only, not the sender or an endorsement.",
      );
    }
    parts.push(
      "",
      "What you wrote:",
      quoted,
      "",
      "My take:",
      take,
      "",
      reply,
      "",
      sender,
    );
    return parts.join("\n");
  }

  if (draft.format === "counterpoint") {
    return [
      `A different reading — for ${author}`,
      "",
      "From the source:",
      quoted,
      "",
      "A different reading:",
      take,
      "",
      reply,
      "",
      sender,
    ].join("\n");
  }

  // Personal note — no fiction, no presenter, just the letter.
  return [
    `Dear ${author},`,
    "",
    `You wrote:`,
    quoted,
    "",
    take,
    "",
    reply,
    "",
    sender,
  ].join("\n");
}
