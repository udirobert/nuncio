/**
 * Monid adapter — the free sft LinkedIn tools only:
 * `/free/linkedin/enrich` (one profile) and `/free/linkedin/search`
 * (prospect rows). Server-side, fail-closed: each catalog entry is
 * re-inspected before every run and the call only proceeds when the tool is
 * exactly the expected free tool (flat PER_CALL USD 0). Anything else is a
 * mismatch, not a lookup.
 */

const MONID_API_BASE = "https://api.monid.ai/v1";
const REQUEST_TIMEOUT_MS = 30_000;
const MAX_NAME_LENGTH = 200;
const MAX_HOOK_LENGTH = 300;

const enrichTool = { provider: "sft", endpoint: "/free/linkedin/enrich" } as const;
const searchTool = { provider: "sft", endpoint: "/free/linkedin/search" } as const;

export type MonidErrorKind =
  | "config"
  | "not_found"
  | "quota"
  | "blocked"
  | "mismatch"
  | "unavailable";

export class MonidError extends Error {
  constructor(
    public kind: MonidErrorKind,
    message: string,
  ) {
    super(message);
    this.name = "MonidError";
  }
}

// Raw-string gate before the URL parser can normalize dot-segments,
// backslashes, credentials or a default port into something else.
const LINKEDIN_PROFILE_RE =
  /^https:\/\/(?:www\.)?linkedin\.com\/in\/([a-z0-9-]+)\/?(?:[?#][^\s]*)?$/i;

/**
 * Validate and canonicalize a public LinkedIn person URL.
 * Accepts only https://(www.)linkedin.com/in/<slug> — query and fragment are
 * stripped on the way to the canonical https://www.linkedin.com/in/<slug>.
 */
export function linkedInProfileUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 2000) return null;
  const match = LINKEDIN_PROFILE_RE.exec(trimmed);
  if (!match) return null;
  const canonical = `https://www.linkedin.com/in/${match[1]}`;
  return canonical.length <= 2000 ? canonical : null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function mismatch(detail: string): MonidError {
  return new MonidError("mismatch", `Monid catalog entry changed: ${detail}`);
}

/** The catalog price must be exactly { type:'PER_CALL', amount:{currency:'USD',value:0} }. */
function assertFreePrice(price: unknown): void {
  const p = asRecord(price);
  if (!p || Object.keys(p).length !== 2) throw mismatch("malformed price");
  if (p.type !== "PER_CALL") throw mismatch("price is not a flat per-call price");
  const amount = asRecord(p.amount);
  if (!amount || Object.keys(amount).length !== 2) throw mismatch("malformed price amount");
  if (amount.currency !== "USD" || amount.value !== 0) {
    throw mismatch("price is not free");
  }
}

/** Common catalog-entry checks shared by every free tool we call. */
function assertCommonTool(spec: unknown, tool: { provider: string; endpoint: string }): Record<string, unknown> {
  const t = asRecord(spec);
  if (!t) throw mismatch("inspect returned no tool spec");
  if (t.provider !== tool.provider || t.endpoint !== tool.endpoint) {
    throw mismatch("provider/endpoint is not the expected free tool");
  }
  if (t.method !== "POST") throw mismatch("method is not POST");
  const tags = Array.isArray(t.tags) ? t.tags : [];
  if (!tags.includes("free")) throw mismatch("tool is not tagged free");
  assertFreePrice(t.price);
  return t;
}

function assertNoRequiredParams(input: Record<string, unknown>): void {
  for (const key of ["path", "pathParams", "query", "queryParams", "params", "headers"]) {
    if (input[key] === undefined) continue;
    const sub = asRecord(input[key]);
    if (!sub) throw mismatch(`input.${key} is malformed`);
    if (sub.required !== undefined && (!Array.isArray(sub.required) || sub.required.length > 0)) {
      throw mismatch(`input.${key} has required fields`);
    }
    const subProps = asRecord(sub.properties);
    if ((subProps && Object.keys(subProps).length > 0) || sub.type !== "object") {
      throw mismatch(`input.${key} declares fields`);
    }
  }
}

/**
 * Enrich spec: object json body whose only property and only required field
 * is a string `url`.
 */
export function assertFreeEnrichTool(spec: unknown): void {
  const t = assertCommonTool(spec, enrichTool);
  const input = asRecord(t.input);
  if (!input || input.bodyType !== "json") throw mismatch("input is not a json body");
  const body = asRecord(input.body);
  if (!body || body.type !== "object") throw mismatch("input body is not an object");
  const props = asRecord(body.properties);
  const propKeys = props ? Object.keys(props) : [];
  if (propKeys.length !== 1 || asRecord(props?.url)?.type !== "string") {
    throw mismatch("body has fields other than a string url");
  }
  const required = body.required;
  if (!Array.isArray(required) || required.length !== 1 || required[0] !== "url") {
    throw mismatch("body requires more than url");
  }
  assertNoRequiredParams(input);
}

const SEARCH_STRING_FIELD = { type: "string", minLength: 1, maxLength: 120 } as const;

/**
 * Search spec (verified against Monid inspect): object json body with exactly
 * the five filter properties, no required list, additionalProperties false.
 */
export function assertFreeSearchTool(spec: unknown): void {
  const t = assertCommonTool(spec, searchTool);
  const input = asRecord(t.input);
  if (!input || input.bodyType !== "json") throw mismatch("input is not a json body");
  const body = asRecord(input.body);
  if (!body || body.type !== "object") throw mismatch("input body is not an object");
  if (body.additionalProperties !== false) throw mismatch("body allows extra fields");

  const props = asRecord(body.properties);
  const keys = props ? Object.keys(props).sort() : [];
  const expected = ["company", "keywords", "limit", "location", "title"];
  if (keys.length !== expected.length || !expected.every((k, i) => k === keys[i])) {
    throw mismatch("search body fields changed");
  }
  for (const field of ["title", "company", "location"]) {
    const p = asRecord(props?.[field]);
    if (
      p?.type !== SEARCH_STRING_FIELD.type ||
      p.minLength !== SEARCH_STRING_FIELD.minLength ||
      p.maxLength !== SEARCH_STRING_FIELD.maxLength
    ) {
      throw mismatch(`search ${field} field changed`);
    }
  }
  const keywords = asRecord(props?.keywords);
  if (keywords?.type !== "string" || keywords.minLength !== 1 || keywords.maxLength !== 200) {
    throw mismatch("search keywords field changed");
  }
  const limit = asRecord(props?.limit);
  if (limit?.type !== "integer" || limit.minimum !== 1 || limit.maximum !== 10) {
    throw mismatch("search limit field changed");
  }
  if (body.required !== undefined && (!Array.isArray(body.required) || body.required.length > 0)) {
    throw mismatch("search body requires fields");
  }
  assertNoRequiredParams(input);
}

/**
 * Reported USD cost — must be exactly zero wherever present, null only when
 * neither cost field exists. Malformed or contradictory reports are rejected.
 */
function reportedCostUsd(run: Record<string, unknown>): 0 | null {
  if (!("cost" in run) && !("billing" in run)) return null;
  if ("cost" in run) {
    const cost = asRecord(run.cost);
    if (cost?.currency !== "USD" || cost.value !== 0) {
      throw mismatch("expected a zero USD cost");
    }
  }
  if ("billing" in run) {
    const legacy = asRecord(asRecord(run.billing)?.reportedCost);
    if (
      legacy?.currency !== "USD" ||
      legacy.value !== 0 ||
      typeof legacy.unit !== "string" ||
      !["CENT", "DOLLAR", "MICRO_DOLLAR"].includes(legacy.unit)
    ) {
      throw mismatch("expected a zero USD billing report");
    }
  }
  return 0;
}

function boundedText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= max ? trimmed : null;
}

async function postMonid(
  path: "inspect" | "run",
  payload: Record<string, unknown>,
  apiKey: string,
  send: typeof fetch,
  notFoundMessage: string,
): Promise<Record<string, unknown>> {
  let res: Response;
  try {
    res = await send(`${MONID_API_BASE}/${path}`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(payload),
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new MonidError("unavailable", "Monid lookup service unreachable");
  }
  if (res.status === 404) throw new MonidError("not_found", notFoundMessage);
  if (res.status === 429) throw new MonidError("quota", "Monid lookup quota reached");
  if (res.status !== 200) {
    throw new MonidError("unavailable", "Monid lookup request failed");
  }
  const body = await res.json().catch(() => null);
  const record = asRecord(body);
  if (!record) throw new MonidError("unavailable", "Monid returned a malformed response");
  return record;
}

interface FreeTool {
  provider: string;
  endpoint: string;
  validate: (spec: unknown) => void;
  notFound: string;
}

/**
 * Inspect-then-run for a free Monid tool. The catalog entry must still be
 * exactly the expected free tool, and the run must be a completed POST for
 * that same tool at USD 0. Never trusts caller-supplied endpoints.
 */
async function runFree(
  tool: FreeTool,
  body: Record<string, unknown>,
  apiKey: string,
  send: typeof fetch,
): Promise<{ output: Record<string, unknown>; costUsd: 0 | null }> {
  const inspect = await postMonid(
    "inspect",
    { provider: tool.provider, endpoint: tool.endpoint },
    apiKey,
    send,
    "Monid inspect endpoint not found",
  );
  tool.validate(inspect);

  const run = await postMonid(
    "run",
    { provider: tool.provider, endpoint: tool.endpoint, input: { body }, maxCost: 0 },
    apiKey,
    send,
    tool.notFound,
  );

  if (run.status === "BLOCKED") {
    throw new MonidError("blocked", "Monid blocked the lookup");
  }
  if (run.status !== "COMPLETED") {
    throw new MonidError("unavailable", "Monid lookup did not complete");
  }
  if (run.provider !== tool.provider || run.endpoint !== tool.endpoint) {
    throw mismatch("unexpected lookup tool");
  }
  assertFreePrice(run.price);

  const httpStatus = asRecord(run.providerResponse)?.httpStatus;
  if (httpStatus === 404) {
    throw new MonidError("not_found", tool.notFound);
  }
  if (httpStatus !== 200) {
    throw new MonidError("unavailable", "Monid provider unavailable");
  }

  const output = asRecord(run.output);
  if (!output) throw mismatch("run returned no output");
  return { output, costUsd: reportedCostUsd(run) };
}

export interface LinkedInLookup {
  name: string;
  hook: string;
  /** Reported USD cost of the Monid call; null when billing was not reported. */
  costUsd: 0 | null;
}

/**
 * Look up one canonical public LinkedIn profile URL through Monid's free
 * enrich. Returns only a name, a factual hook and the reported cost — never
 * raw provider output, never contact identifiers.
 */
export async function lookupLinkedIn(
  url: string,
  apiKey: string,
  send: typeof fetch = fetch,
): Promise<LinkedInLookup> {
  if (!apiKey) throw new MonidError("config", "Monid API key is not configured");
  const canonical = linkedInProfileUrl(url);
  if (!canonical) throw new MonidError("mismatch", "Not a public LinkedIn profile URL");

  const { output: out, costUsd } = await runFree(
    {
      ...enrichTool,
      validate: assertFreeEnrichTool,
      notFound: "Public LinkedIn profile not found",
    },
    { url: canonical },
    apiKey,
    send,
  );

  const name = boundedText(out.name, MAX_NAME_LENGTH);
  if (!name) throw mismatch("profile has no usable name");

  let hook = boundedText(out.headline, MAX_HOOK_LENGTH);
  if (!hook) {
    const title = boundedText(out.title, MAX_HOOK_LENGTH);
    const company = boundedText(out.company, 120);
    hook = title ? (company ? `${title} at ${company}` : title) : null;
  }
  if (!hook || hook.length > MAX_HOOK_LENGTH) throw mismatch("profile has no usable hook");

  if (out.linkedinUrl != null) {
    if (linkedInProfileUrl(out.linkedinUrl) !== canonical) {
      throw mismatch("returned profile is a different person");
    }
  }

  return { name, hook, costUsd };
}

// ── Prospect search ──────────────────────────────────────────────────

export type Filters = {
  title?: string;
  company?: string;
  location?: string;
  keywords?: string;
  limit: number;
};

export type Prospect = {
  name: string;
  title: string;
  company: string;
  location: string;
  headline: string;
  url: string;
};

const FILTER_KEYS = new Set(["title", "company", "location", "keywords", "limit"]);
const STRING_FILTERS = ["title", "company", "location", "keywords"] as const;

/**
 * Validate caller search filters. Only the five allowlisted keys; at least
 * one real text filter; `limit` an integer 1–10 (default 5).
 */
export function parseSearch(raw: unknown): Filters | null {
  const input = asRecord(raw);
  if (!input) return null;
  for (const key of Object.keys(input)) {
    if (!FILTER_KEYS.has(key)) return null;
  }
  const filters: Filters = { limit: 5 };
  let hasFilter = false;
  for (const field of STRING_FILTERS) {
    const value = input[field];
    if (value === undefined) continue;
    const max = field === "keywords" ? 200 : 120;
    if (typeof value !== "string" || !value.trim() || value.trim().length > max) return null;
    filters[field] = value.trim();
    hasFilter = true;
  }
  if (input.limit !== undefined) {
    const limit = input.limit;
    if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 10) {
      return null;
    }
    filters.limit = limit;
  }
  return hasFilter ? filters : null;
}

const PERSON_FIELD_MAX = 200;

function displayField(value: unknown): string {
  return boundedText(value, PERSON_FIELD_MAX) ?? "";
}

/**
 * Search public LinkedIn prospects through Monid's free search. Returns
 * deduplicated, display-safe prospect rows — never contact identifiers.
 */
export async function searchLinkedIn(
  filters: Filters,
  apiKey: string,
  send: typeof fetch = fetch,
): Promise<{ people: Prospect[]; costUsd: 0 | null }> {
  if (!apiKey) throw new MonidError("config", "Monid API key is not configured");
  const checked = parseSearch(filters);
  if (!checked) throw mismatch("invalid search filters");

  const body: Record<string, unknown> = {};
  for (const field of STRING_FILTERS) {
    if (checked[field]) body[field] = checked[field];
  }
  body.limit = checked.limit;

  const { output, costUsd } = await runFree(
    {
      ...searchTool,
      validate: assertFreeSearchTool,
      notFound: "No usable matches. Try fewer filters.",
    },
    body,
    apiKey,
    send,
  );

  const rows = output.people;
  if (!Array.isArray(rows)) throw mismatch("search returned no people list");

  const seen = new Set<string>();
  const people: Prospect[] = [];
  for (const row of rows.slice(0, checked.limit)) {
    const person = asRecord(row);
    if (!person) continue;
    const url = linkedInProfileUrl(person.linkedinUrl);
    if (!url) continue;
    const dedupeKey = url.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    const name = displayField(person.name);
    const title = displayField(person.title);
    const headline = displayField(person.headline);
    if (!name || (!title && !headline)) continue;
    seen.add(dedupeKey);
    people.push({
      name,
      title,
      company: displayField(person.company),
      location: displayField(person.location),
      headline,
      url,
    });
  }

  if (people.length === 0) {
    throw new MonidError("not_found", "No usable matches. Try fewer filters.");
  }
  return { people, costUsd };
}
