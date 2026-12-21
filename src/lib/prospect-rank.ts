/**
 * Prospect ranking for the Keiki search tool — transparent word-overlap
 * evidence only. No model scoring, no invented fit: every reason traces to
 * the sender's filters or stated priority.
 */

import type { Filters, Prospect } from "@/lib/monid-linkedin";

const words = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

export function rankProspects(people: Prospect[], filters: Filters, priority = "") {
  const wanted = [...new Set(words(priority).filter((w) => w.length > 2))];
  return people
    .map((person) => {
      const evidence = new Set(words([person.title, person.company, person.headline].join(" ")));
      const overlap = wanted.filter((w) => evidence.has(w));
      const matches = (["title", "company", "location"] as const).filter((field) => {
        const q = filters[field];
        return q && person[field].toLowerCase().includes(q.toLowerCase());
      });
      const reasons = [
        overlap.length ? `Profile mentions ${overlap.join(" and ")}` : "",
        matches.length ? `Matches ${matches.join(" and ")}` : "",
      ].filter(Boolean);
      return {
        person,
        overlap: overlap.length,
        matches: matches.length,
        reason: reasons.join(". ") || "Search result only; verify the fit.",
      };
    })
    .sort((a, b) => b.overlap - a.overlap || b.matches - a.matches)
    .map(({ person, reason }) => ({ ...person, reason }));
}
