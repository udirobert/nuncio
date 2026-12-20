/**
 * Sample-mode fixtures for the local Keiki × Monid preview.
 *
 * Three clearly fictional people, deliberately unsorted so ranking visibly
 * changes the order. Injected as `send` into the real signed handler — the
 * same inspect/run contract the live adapter validates, minus billing so
 * every receipt reads costUsd:null ("billing was not reported").
 */

import type { ChannelDraftInput } from "../src/lib/pipeline/channel-draft";

const FREE_PRICE = { type: "PER_CALL", amount: { currency: "USD", value: 0 } };

const ENRICH_SPEC = {
  provider: "sft",
  endpoint: "/free/linkedin/enrich",
  method: "POST",
  tags: ["free"],
  price: FREE_PRICE,
  input: {
    bodyType: "json",
    body: { type: "object", properties: { url: { type: "string" } }, required: ["url"] },
  },
};

const SEARCH_SPEC = {
  provider: "sft",
  endpoint: "/free/linkedin/search",
  method: "POST",
  tags: ["free"],
  price: FREE_PRICE,
  input: {
    bodyType: "json",
    body: {
      type: "object",
      properties: {
        title: { type: "string", minLength: 1, maxLength: 120 },
        company: { type: "string", minLength: 1, maxLength: 120 },
        location: { type: "string", minLength: 1, maxLength: 120 },
        keywords: { type: "string", minLength: 1, maxLength: 200 },
        limit: { type: "integer", minimum: 1, maximum: 10, default: 10 },
      },
      additionalProperties: false,
    },
  },
};

const SAMPLE_PEOPLE = [
  {
    name: "Mira Shah",
    title: "Head of Growth",
    company: "Fieldwork",
    location: "San Francisco",
    headline: "Head of Growth at Fieldwork | Product-led acquisition",
    linkedinUrl: "https://www.linkedin.com/in/nuncio-sample-mira-shah",
  },
  {
    name: "Theo Jameson",
    title: "Head of Growth",
    company: "Coastline",
    location: "San Francisco",
    headline: "Head of Growth at Coastline | Developer communities",
    linkedinUrl: "https://www.linkedin.com/in/nuncio-sample-theo-jameson",
  },
  {
    name: "Jordan Lee",
    title: "Head of Growth",
    company: "Northwind",
    location: "San Francisco",
    headline: "Head of Growth at Northwind | Developer onboarding",
    linkedinUrl: "https://www.linkedin.com/in/nuncio-sample-jordan-lee",
  },
];

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function matches(person: (typeof SAMPLE_PEOPLE)[number], body: Record<string, unknown>): boolean {
  const contains = (value: string, query: unknown) =>
    typeof query !== "string" || value.toLowerCase().includes(query.trim().toLowerCase());
  if (!contains(person.title, body.title)) return false;
  if (!contains(person.company, body.company)) return false;
  if (!contains(person.location, body.location)) return false;
  if (typeof body.keywords === "string") {
    const haystack = `${person.name} ${person.title} ${person.company} ${person.headline}`.toLowerCase();
    const terms = body.keywords.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.every((t) => haystack.includes(t))) return false;
  }
  return true;
}

/** Sample-only replacement for fetch — same inspect/run contract, no network. */
export const sampleFetch: typeof fetch = async (url, init) => {
  const path = String(url);
  const payload = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;

  if (path.endsWith("/inspect")) {
    if (payload.endpoint === "/free/linkedin/enrich") return json(ENRICH_SPEC);
    if (payload.endpoint === "/free/linkedin/search") return json(SEARCH_SPEC);
    return json({}, 404);
  }

  if (path.endsWith("/run")) {
    const body = (payload.input as Record<string, unknown>)?.body as Record<string, unknown> ?? {};
    if (payload.endpoint === "/free/linkedin/search") {
      const limit = typeof body.limit === "number" ? body.limit : 10;
      const people = SAMPLE_PEOPLE.filter((p) => matches(p, body)).slice(0, limit);
      return json({
        status: "COMPLETED",
        provider: "sft",
        endpoint: "/free/linkedin/search",
        price: FREE_PRICE,
        providerResponse: { httpStatus: 200 },
        output: { people },
      });
    }
    if (payload.endpoint === "/free/linkedin/enrich") {
      const person = SAMPLE_PEOPLE.find((p) => p.linkedinUrl === body.url);
      if (!person) {
        return json({
          status: "COMPLETED",
          provider: "sft",
          endpoint: "/free/linkedin/enrich",
          price: FREE_PRICE,
          providerResponse: { httpStatus: 404 },
          output: {},
        });
      }
      return json({
        status: "COMPLETED",
        provider: "sft",
        endpoint: "/free/linkedin/enrich",
        price: FREE_PRICE,
        providerResponse: { httpStatus: 200 },
        output: {
          name: person.name,
          headline: person.headline,
          title: person.title,
          company: person.company,
          linkedinUrl: person.linkedinUrl,
        },
      });
    }
    return json({}, 404);
  }

  return json({}, 404);
};

const ROLE_LINE_RE = /^head of\s+(.+?)\s+at\s+(.+)$/i;

/** Server-only, no-LLM rule-based writer injected into the signed handler. */
export function previewDraft(input: ChannelDraftInput): Promise<string> {
  if (!("firstTouch" in input)) return Promise.reject(new Error("previewDraft only writes first touches"));
  const first = input.recipientName.split(/\s+/)[0] || "there";
  const topic = input.senderBrief.trim().replace(/\s+/g, " ").slice(0, 120) || "your work";
  const hookMain = input.hook.split(/\s*[|•·]\s*/)[0].trim().slice(0, 200);

  const lead = ROLE_LINE_RE.exec(hookMain);
  const opener = lead
    ? `I saw you lead ${lead[1].toLowerCase()} at ${lead[2]}.`
    : `I noticed “${hookMain}” on your profile.`;

  let draft = `Hi ${first}, ${opener} When it comes to ${topic}, what’s one change that’s helped your team? I’d love to compare notes.`;
  if (draft.length > 299) {
    draft = `Hi ${first}, open to comparing notes on ${topic}?`;
  }
  return Promise.resolve(draft);
}
