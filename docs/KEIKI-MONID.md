# Keiki × Monid — nuncio first-touch plan

A distinct contest entry from Keiki × Maritime. One small wedge, done honestly:

> **Text a public LinkedIn profile and your goal. Get one real reason to reach out and a first message you can edit in iMessage.**

## The wedge

Target: the **first-touch slice of a founder's Sales Navigator Core** seat — prospect search, profile research, and the first message; not network management, InMail, bulk search, or sending. We are not chasing feature parity with a $119.99/mo (US Core list price — recheck before recording; [compare-plans](https://business.linkedin.com/sales-solutions/compare-plans)) seat.

- **Keiki** owns the conversation: asks for who to find and the goal, shows ranked prospects and the draft, takes revisions, lives in iMessage.
- **nuncio** is two signed webhook tools: `nuncio_find_prospects` (search + transparent ranking) and `nuncio_first_touch` (one profile → one draft).
- **Monid** provides public-only data via two **free** endpoints — `sft /free/linkedin/search` and `sft /free/linkedin/enrich` (30/day/workspace, subject to shared limits — [free-linkedin-api](https://monid.ai/lp/free-linkedin-api), [openapi.json](https://monid.ai/openapi.json)). The adapter re-inspects each catalog entry before every run and fails closed if it is no longer exactly free (flat `PER_CALL` USD 0, POST, exact body schema).

**Receipts are Monid lookup only.** `costUsd` is the reported cost of that one lookup (or `null` when billing is not reported) — never LLM cost, never channel cost, never a total. Drafting uses the app's existing LLM provider chain, so live usage can cost money.

## Demo rules

- Search once, enrich only the chosen person — never auto-enrich the whole shortlist.
- Ranking reasons are word-overlap evidence only: "Matches title and location", "Profile mentions onboarding" — no scores, no invented fit.
- Draft under 300 characters, addressed by first name, built from the lookup hook + sender goal, labelled for human review.
- One follow-up revision edits the existing draft in-thread — **no new lookup**.
- The video/live-twin upgrade path exists elsewhere in the product and is **not** in this demo.
- No X scraping, no automatic sends, no paid fallback — if the free lookup fails, the tool says so.

## Status

| Piece | State |
| --- | --- |
| `src/lib/monid-linkedin.ts` — fail-closed adapters (enrich + search) | ✅ local, unit-tested offline |
| `src/lib/keiki.ts` — HMAC signature verification (raw body, seconds/ms timestamps) | ✅ local, unit-tested offline |
| `src/lib/keiki-tools.ts` + `src/lib/prospect-rank.ts` — shared signed path, evidence ranking | ✅ local |
| `POST /api/keiki/identity` — signed anonymous identity (`{ userId: null }`) | ✅ local; hosted deploy pending |
| `POST /api/keiki/research-and-draft`, `POST /api/keiki/search` — tool webhooks | ✅ local; hosted deploy pending |
| Enrich against live Monid | ✅ confirmed once by maintainer |
| Search + draft against live Monid | ✅ confirmed Dec 20, 2026 (maintainer, frozen record below) |
| `keiki/tool.json`, `keiki/search.json`, `keiki/instructions.md` | ✅ ready to register |
| `keiki/preview.*` + `keiki/sample.ts` — local interactive demo | ✅ sample + `--live` modes |
| Hosted deploy + callbacks registered with Keiki | ⏳ pending |
| Signed callback verified end-to-end + iMessage demo recording | ⏳ pending |
| Judge repo access + submission form | ⏳ pending |

Docs sources: Keiki [billing-agent-example](https://onkeiki.com/docs/billing-agent-example) and [developer-api](https://onkeiki.com/docs/developer-api); Monid [openapi.json](https://monid.ai/openapi.json).

### Verified live run (Dec 20, 2026 — frozen record, do not re-measure)

Signed `nuncio_find_prospects` + `nuncio_first_touch` against real Monid, through the preview's live path:

- Input `{title:'Head of Growth', location:'San Francisco', limit:3, priority:'developer onboarding'}` → 3 ranked prospects, first reason "Matches title and location".
- First profile enriched via the same URL; preview's rule-based draft: 142 characters.
- Both provider calls `httpStatus 200`, `COMPLETED`; search USD 0, enrich USD 0.
- No Keiki, no LLM, no sends — Monid lookups only.

The only Monid key scope this integration needs is **Runs > create**; the adapter sends `maxCost: 0`, so a paid run cannot be created even by accident. Signed-callback delivery over real Keiki webhooks remains unverified until hosted deploy — the preview signs with the same HMAC but is a local simulation, and the sample mode's fetch is a fixture, not a call.

## Local preview

A standalone, loopback-only interactive demo that drives the real signed handler — same HMAC, same governance, same adapter — not a mock UI:

```bash
# Sample data only — three fictional profiles, injected fetch, no calls anywhere
node --import tsx keiki/preview.ts

# Free Monid only — requires MONID_API_KEY via env file; still no remote LLM
node --env-file=.env.local --import tsx keiki/preview.ts --live
```

Then open `http://127.0.0.1:4173`. The page shows `Local preview · Sample data` or `Local preview · Live Monid` accordingly. In sample mode the server injects a fixture fetch and a rule-based writer; in `--live` mode it uses the real `fetch` for Monid (free endpoints only) and still the local writer — drafting never hits a remote model in the preview.

The composer is deliberately stricter than the Keiki agent prompt: the page parses `Find [1–10] [role] [at company] [in location]`, while `keiki/instructions.md` lets the real agent extract filters from free text. The page's HMAC is the same algorithm Keiki uses, but the signing secret here is ephemeral per server start — it proves the verification path, not a live Keiki credential. If a recording is ever made against real Keiki callbacks, note that signed requests expire after five minutes — a paused take needs a fresh call.

## Setup

Server-only env vars (placeholders in `.env.example`; never committed):

- `MONID_API_KEY` — Monid server key, sent as bearer on `POST https://api.monid.ai/v1/{inspect,run}`.
- `KEIKI_IDENTITY_SECRET` — HMAC secret (min 16 chars) verifying `X-Keiki-Signature` on both Keiki callbacks. Both routes return 503 when unset or too short.

Registering with Keiki once deployed:

1. Set the deployment identity to the signed identity callback, sharing the same secret:

   ```json
   {"identity":{"webhook_url":"https://nuncio.persidian.com/api/keiki/identity","secret":"<same secret as KEIKI_IDENTITY_SECRET>"}}
   ```

   The callback always resolves to `{ "userId": null }` — the conversation gets no Nuncio account privileges.

2. Register `keiki/search.json` (`nuncio_find_prospects`) and `keiki/tool.json` (`nuncio_first_touch`) as webhook tools via `POST /api/v1/developer/tools` with an agent-bound developer key. `webhookUrl` inside each JSON is the tool callback — a different field from the identity `webhook_url`.
3. Add `keiki/instructions.md` to the agent's prompt.

Verification once deployed:

1. `curl -X POST .../api/keiki/identity` unsigned → 401; signed with `sha256=` HMAC over `{seconds-timestamp}.{body}` → `{ "userId": null }`.
2. Search signed with a **millisecond** timestamp over `{ms}.{body}` carrying `{input:{title, location, priority}}` → `{ ok, people:[…ranked], monid:{costUsd} }`.
3. Draft signed the same way carrying `{input:{url, senderBrief}}` → `{ ok, hook, draft, monid:{costUsd} }`.
4. Stale timestamp (>5 min), tampered body, or wrong timestamp unit → 401 before any lookup runs.

## Recording beats (iMessage or the local preview)

1. "Find a few Heads of Growth in San Francisco — I want to compare notes on developer onboarding."
2. Ranked shortlist lands: names, roles, companies, one evidence reason each. "Why Jordan?" → the returned evidence, nothing else.
3. "Draft for Jordan." → hook + source, the draft verbatim, the receipt (`Monid profile lookup: $0.00`, or "billing was not reported").
4. "Shorter, warmer." → edited draft in-thread, labelled an edit, no new lookup.
5. Honesty beat: a non-profile URL gets a plain 400; a failed lookup says what is missing.

## Submission

- [Contest code](https://github.com/udirobert/nuncio/tree/keiki-monid) · [Submission form](https://forms.gle/uPD9ynYhXwpuWFUZ7)
- Deadline: Dec 19 midnight PT (previously advertised extension) — confirm eligibility before submitting; no claim that the window is still open.
- X copy (attach the local sample recording; live iMessage pending):

> Who should I reach out to first?
>
> nuncio finds LinkedIn prospects, explains the shortlist and drafts one DM. No Sales Navigator seat.
>
> Sample preview. Separate @MonidHQ test: 3 matches + 1 profile read, $0 lookup cost. @onkeiki iMessage pending.
>
> https://github.com/udirobert/nuncio/tree/keiki-monid

- X copy (only AFTER real iMessage proof exists):

> In iMessage: "find me Heads of Growth in SF." One free @MonidHQ search, a ranked shortlist with reasons, then one first message I can edit — the Sales Navigator first-touch slice without the seat. Nothing is sent. Repo + demo: https://github.com/udirobert/nuncio/tree/keiki-monid @onkeiki

Keep the receipt wording exact in whatever ships: it is the lookup cost only.
