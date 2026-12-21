/**
 * Shared signed-handler for the Keiki tool webhooks.
 *
 * Both actions — 'search' (prospect search) and 'draft' (one profile → one
 * first-touch DM) — take the same road: HMAC signature on the raw body,
 * JSON envelope, input allowlist, shared per-IP rate bucket, anonymous
 * governance subject, access + dual-host pre checks, then exactly one Monid
 * free lookup. `context` is never read. Dependencies are injectable only by
 * server-side callers (the local preview), never from the request.
 */

import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientId, RATE_LIMITS } from "@/lib/rate-limit";
import { applyPost, checkAccess, checkPre } from "@/lib/governance/service";
import type { GovernanceSubject } from "@/lib/governance/types";
import { traced } from "@/lib/neatlogs";
import { keikiSecret, readRawBody, verifyKeikiSignature } from "@/lib/keiki";
import {
  linkedInProfileUrl,
  lookupLinkedIn,
  MonidError,
  parseSearch,
  searchLinkedIn,
  type Prospect,
} from "@/lib/monid-linkedin";
import { draftChannelMessage, FORBIDDEN_TERMS } from "@/lib/pipeline/channel-draft";
import { rankProspects } from "@/lib/prospect-rank";

const MAX_BRIEF_LENGTH = 1000;
const MAX_SENDER_NAME_LENGTH = 100;
const MAX_PRIORITY_LENGTH = 100;
const DRAFT_INPUT_KEYS = new Set(["url", "senderBrief", "senderName"]);
const SEARCH_INPUT_KEYS = new Set(["title", "company", "location", "keywords", "limit", "priority"]);
const WORD_SPLIT = /[^\p{L}\p{M}\p{N}'’-]+/u;
const LINK_LIKE = /https?:\/\/|www\.|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\b/i;

export type ToolDeps = {
  send?: typeof fetch;
  draft?: typeof draftChannelMessage;
};

function error(status: number, message: string) {
  return NextResponse.json({ ok: false, error: message }, { status });
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

/** Sanitized prospect fields may collapse to just "[email redacted]" — that is not usable evidence. */
function evidenceText(value: unknown): string | undefined {
  return optionalString(
    typeof value === "string" ? value.replace(/\[(?:phone|email) redacted\]/g, "") : value,
  );
}

function monidErrorStatus(kind: MonidError["kind"]): number {
  switch (kind) {
    case "not_found": return 404;
    case "quota": return 429;
    case "blocked": return 403;
    case "mismatch": return 502;
    default: return 503;
  }
}

/** A draft must read as a safe human-reviewable DM or it goes back empty-handed. */
function draftProblem(draft: string, firstName: string): string | null {
  const text = draft.trim();
  if (text.length < 1 || text.length > 299) return "Draft was not a valid short message";
  const lower = text.toLowerCase();
  if (!firstName || !lower.split(WORD_SPLIT).includes(firstName.toLowerCase())) {
    return "Draft did not use the recipient's name";
  }
  if (LINK_LIKE.test(text)) return "Draft contained a link";
  for (const term of FORBIDDEN_TERMS) {
    if (lower.includes(term)) return "Draft contained a forbidden phrase";
  }
  return null;
}

async function searchAction(
  input: Record<string, unknown>,
  subject: GovernanceSubject,
  apiKey: string,
  send: typeof fetch,
) {
  const priority = input.priority;
  if (
    priority !== undefined &&
    (typeof priority !== "string" || !priority.trim() || priority.length > MAX_PRIORITY_LENGTH)
  ) {
    return error(400, "input.priority must be a short plain-text focus");
  }
  const { priority: _drop, ...filterInput } = input;
  void _drop;
  const filters = parseSearch(filterInput);
  if (!filters) {
    return error(400, "Provide at least one of title, company, location or keywords");
  }

  let result: Awaited<ReturnType<typeof searchLinkedIn>>;
  try {
    result = await searchLinkedIn(filters, apiKey, send);
  } catch (err) {
    if (err instanceof MonidError) return error(monidErrorStatus(err.kind), err.message);
    return error(503, "Prospect search unavailable");
  }

  // Injection sweep on the prospect-controlled display fields; canonical
  // profile URLs are preserved separately so redaction can never corrupt
  // the link the draft step depends on.
  const swept = await applyPost(
    subject,
    "pipeline.research",
    result.people.map((person) => ({
      name: person.name,
      title: person.title,
      company: person.company,
      location: person.location,
      headline: person.headline,
    })),
  ).catch(() => error(503, "Search review unavailable"));
  if (swept instanceof NextResponse) return swept;
  const cleaned = await applyPost(subject, "mcp.research_and_draft", swept.value)
    .catch(() => error(503, "Search review unavailable"));
  if (cleaned instanceof NextResponse) return cleaned;

  const rows = Array.isArray(cleaned.value) ? cleaned.value : [];
  const people: Prospect[] = [];
  rows.forEach((row, index) => {
    const fields = asRecord(row);
    if (!fields) return;
    const name = evidenceText(fields.name);
    const title = evidenceText(fields.title) ?? "";
    const headline = evidenceText(fields.headline) ?? "";
    if (!name || (!title && !headline)) return;
    people.push({
      name,
      title,
      company: optionalString(fields.company) ?? "",
      location: optionalString(fields.location) ?? "",
      headline,
      url: result.people[index].url,
    });
  });
  if (people.length === 0) {
    return error(422, "Search evidence failed review");
  }

  return NextResponse.json({
    ok: true,
    people: rankProspects(people, filters, optionalString(priority) ?? ""),
    monid: { endpoint: "/free/linkedin/search", costUsd: result.costUsd },
  });
}

async function draftAction(
  input: Record<string, unknown>,
  subject: GovernanceSubject,
  apiKey: string,
  deps: ToolDeps,
) {
  const url = linkedInProfileUrl(input.url);
  if (!url) {
    return error(400, "input.url must be a public https://www.linkedin.com/in/... profile URL");
  }
  if (
    typeof input.senderBrief !== "string" ||
    !input.senderBrief.trim() ||
    input.senderBrief.length > MAX_BRIEF_LENGTH
  ) {
    return error(400, "input.senderBrief is required and must be at most 1000 characters");
  }
  const senderBrief = input.senderBrief.trim();
  if (
    input.senderName !== undefined &&
    (typeof input.senderName !== "string" || input.senderName.length > MAX_SENDER_NAME_LENGTH)
  ) {
    return error(400, "input.senderName must be a string of at most 100 characters");
  }
  const senderName = optionalString(input.senderName);

  const send = deps.send ?? fetch;
  const write = deps.draft ?? draftChannelMessage;

  return traced({ name: "keiki.first_touch", kind: "WORKFLOW" }, async (span) => {
    span.setAttribute("nuncio.channel", "keiki");

    let lookup;
    try {
      lookup = await lookupLinkedIn(url, apiKey, send);
    } catch (err) {
      if (err instanceof MonidError) {
        return error(monidErrorStatus(err.kind), err.message);
      }
      return error(503, "Profile lookup unavailable");
    }

    // Injection sweep on the prospect-controlled evidence before it can
    // reach the model; emptied evidence is not worth a draft.
    const swept = await applyPost(subject, "pipeline.research", {
      name: lookup.name,
      hook: lookup.hook,
    });
    const cleanName = optionalString(swept.value.name);
    const cleanHook = optionalString(swept.value.hook);
    if (!cleanName || !cleanHook) {
      return error(422, "Profile evidence failed review");
    }

    // Anonymous callers only ever see contact-clean fields.
    const cleaned = await applyPost(subject, "mcp.research_and_draft", {
      name: cleanName,
      hook: cleanHook,
    });
    const recipientName = optionalString(cleaned.value.name);
    const safeHook = optionalString(cleaned.value.hook);
    if (!recipientName || !safeHook) {
      return error(422, "Profile evidence failed review");
    }

    let rawDraft: string;
    try {
      rawDraft = await write({
        firstTouch: true,
        channel: "linkedin",
        recipientName,
        senderName,
        senderBrief,
        hook: safeHook,
      });
    } catch {
      return error(503, "Drafting is temporarily unavailable");
    }

    const governed = await applyPost(subject, "mcp.research_and_draft", {
      draft: rawDraft,
      hook: safeHook,
      recipientName,
    });
    const draft = optionalString(governed.value.draft) ?? "";
    const hook = optionalString(governed.value.hook);
    if (!hook) {
      return error(422, "Profile evidence failed review");
    }

    const firstName = recipientName.split(/\s+/)[0];
    const problem = draftProblem(draft, firstName);
    if (problem) {
      span.setAttribute("nuncio.outcome", "draft_rejected");
      return error(422, `${problem}. Retry for a new draft.`);
    }

    span.setAttribute("nuncio.outcome", "drafted");
    return NextResponse.json({
      ok: true,
      channel: "linkedin",
      source: url,
      hook,
      draft,
      monid: { endpoint: "/free/linkedin/enrich", costUsd: lookup.costUsd },
      review: { passed: true },
    });
  }).catch(() => error(503, "First-touch review unavailable"));
}

/**
 * One signed request path for both Keiki tools. `deps` comes only from
 * server-side callers — the local preview injects a sample fetch and a
 * rule-based writer; production routes inject nothing.
 */
export async function handleTool(
  request: NextRequest,
  action: "search" | "draft",
  deps: ToolDeps = {},
) {
  const secret = keikiSecret();
  if (!secret) {
    return error(503, "Keiki integration not configured");
  }

  const rawBody = await readRawBody(request);
  if (rawBody === null) {
    return error(413, "Request body too large");
  }
  if (!verifyKeikiSignature(request, rawBody, "tool", secret)) {
    return error(401, "Invalid signature");
  }

  let envelope: Record<string, unknown>;
  try {
    const parsed = JSON.parse(rawBody.toString("utf8"));
    if (!asRecord(parsed)) throw new Error("not an object");
    envelope = parsed;
  } catch {
    return error(400, "Invalid request body");
  }

  const input = asRecord(envelope.input);
  if (!input) return error(400, "input is required");
  const allowedKeys = action === "search" ? SEARCH_INPUT_KEYS : DRAFT_INPUT_KEYS;
  for (const key of Object.keys(input)) {
    if (!allowedKeys.has(key)) return error(400, "Unexpected input field");
  }

  const clientId = getClientId(request);
  const limit = await checkRateLimit(clientId, "keikiFirstTouch", RATE_LIMITS.mcpResearchDraft);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: `Rate limited. Try again in ${limit.resetIn} seconds.` },
      { status: 429, headers: { "Retry-After": String(limit.resetIn) } },
    );
  }

  // Keiki callers get no account privileges: governance sees an anonymous
  // subject keyed on the client, exactly like the free MCP surface.
  const subject: GovernanceSubject = { class: "anonymous", clientId };

  const access = await checkAccess(subject, "mcp.research_and_draft");
  if (access.decision === "deny") {
    return error(403, access.reason || "Denied by policy");
  }

  // Both spellings of the host are checked: a denylist entry for either
  // blocks LinkedIn lookups entirely.
  const hostPre = await Promise.all(
    ["linkedin.com", "www.linkedin.com"].map((host) =>
      checkPre(subject, "mcp.research_and_draft", { host }),
    ),
  );
  const denied = hostPre.find((pre) => pre.decision === "deny");
  if (denied) {
    return error(403, denied.reason || "Denied by policy");
  }
  const needsApproval = hostPre.find((pre) => pre.decision === "require_approval");
  if (needsApproval) {
    return error(403, needsApproval.reason || "Approval required by policy");
  }

  const apiKey = process.env.MONID_API_KEY;
  if (!apiKey) {
    return error(503, "Profile lookup is not configured");
  }

  return action === "search"
    ? searchAction(input, subject, apiKey, deps.send ?? fetch)
    : draftAction(input, subject, apiKey, deps);
}
