# nuncio · Keiki × Monid

**Who should I reach out to first?** Find a shortlist, check the evidence, then draft a personalized opener. This replaces the prospect search, profile review and first draft a founder might otherwise use a Sales Navigator seat for. It does not provide InMail, bulk outreach, contact details or automated sending.

[Watch the sample (35 seconds)](https://nuncio.persidian.com/keiki-monid.mp4) · [Contest branch](https://github.com/udirobert/nuncio/tree/keiki-monid)

The recording is hosted on the production site rather than committed here — video files don't belong in the git tree.

## What works today

| Surface | What it demonstrates |
| --- | --- |
| Recording and default local preview | Three fictional prospects. Search, inspect the reason, choose one person, edit or copy a draft. No external lookups. |
| Local preview with `--live` | Real public LinkedIn search and enrichment through Monid. Both preview modes use local rules for writing and edits, not a paid model. |
| HTTPS callbacks | **Live since December 21, 2026.** Signed requests verified end-to-end in production; unsigned or stale requests return 401. |
| Keiki agent | **Live since December 21, 2026.** The nuncio agent is registered on Keiki with both tools and completes the full flow in the dashboard test thread against production. A real iMessage thread on the shared line is the remaining evidence step. |

## Live Monid check · December 20, 2026

Separately from the recording, a locally signed search for `Head of Growth` in `San Francisco` with limit `3` and priority `developer onboarding` returned **three ranked profiles**. The first reason was “Matches title and location”. We enriched only that profile, verified the source URL and produced a 142-character local draft. No messages were sent.

| Simple Free Tools (`sft`) | Result | Reported lookup cost |
| --- | --- | ---: |
| `/free/linkedin/search` | `COMPLETED`, provider HTTP 200 | $0.00 USD |
| `/free/linkedin/enrich` | `COMPLETED`, provider HTTP 200 | $0.00 USD |

These are lookup costs, not total operating costs. The [adapter](../src/lib/monid-linkedin.ts) inspects the exact endpoint, schema, free tag and flat zero-USD price before each run, sends `maxCost: 0` and rejects contradictory billing. Missing receipts stay unknown. Free quotas apply; there is no paid fallback or X scraping. The key itself is not a spending cap.

## Run locally

From the repository root with Node 22 and pnpm 10.33.2:

```sh
pnpm install --frozen-lockfile
node --import tsx keiki/preview.ts
```

Open http://127.0.0.1:4173. Try **Find 3 Heads of Growth in San Francisco** with **developer onboarding** as the priority. Expand **Why this person?**, choose **Draft for Jordan**, then try **Shorter** or **Warmer**. These edits require no lookup. The composer accepts `Find [1–10] [role] [at company] [in location]`. The sample only searches the three included profiles.

For real lookups, stop the sample server, set `MONID_API_KEY` in the ignored `.env.local` and run `node --env-file=.env.local --import tsx keiki/preview.ts --live`. Only Runs → create is needed. Each search and selected profile read uses free quota. Keep this loopback server private. It signs requests with an ephemeral secret; never expose it as the hosted webhook.

[Ranking](../src/lib/prospect-rank.ts) counts unique matching priority words in the public role, company and headline, then matching title/company/location filters. Ties preserve provider order. Priority stays local to the search tool. A match is evidence to review, not a claim about buying intent.

## Connect Keiki when access is available

**Production configuration status (2026-12-21, evening):** steps 1–4 are done and verified live. `MONID_API_KEY` (Runs-only) and `KEIKI_IDENTITY_SECRET` are set in the production environment; the canonical copy is `~/nuncio-env.txt` on the host. The agent is deployed through the **partner deployments API** (`external_ref: "nuncio"`, agent id `3b8c8a40-701f-4f00-925c-2d65ee739451`, model `google/gemini-3.8-flash`) rather than the dashboard: identity webhooks can only be configured there, and identity's shared secret is what signs the tool webhooks. The deployment carries the inline spec from [instructions](../keiki/instructions.md), both tools and `identity: { webhook_url, secret }` in one repeatable request — no `channels` field, so no line can be purchased accidentally. Verified live: unsigned requests to all three routes return 401; a correctly signed search and a signed draft both return 200 with `costUsd: 0` Monid receipts; the dashboard playground thread completed the full flow (search → ranked evidence → profile hook + source → draft verbatim → fact-check reminder). Step 5 remains: a real iMessage thread on the shared line. To join, text the agent's join message (shown by `GET /api/v1/developer/agents/:agentId/channels` under `sharedLine.join`) to the shared number from a phone — no line purchase needed on the active Starter plan.

**Operational lesson (2026-12-21):** the first-touch draft initially failed in production with a 422 because every configured LLM provider was broken at account level — Venice 402 (no balance), Featherless 403 (no subscription), TokenRouter 401 (expired key) — and the flatkey fallback's default `deepseek-v4-1-flash` is a reasoning model that spent the 160-token budget on hidden reasoning, returning empty drafts. Production now pins `FLATKEY_MODEL=gemini-3.5-flash-lite` (non-reasoning) and the token budget is raised in [channel-draft](../src/lib/pipeline/channel-draft.ts). The three dead providers still precede flatkey in the chain, so every LLM feature in production pays three failing attempts before answering — funding or removing them is a product decision, not made here.

1. Configure `MONID_API_KEY` and a strong `KEIKI_IDENTITY_SECRET` (minimum 16 characters) in the server environment only. The hosted draft uses nuncio’s [model-backed writer](../src/lib/pipeline/channel-draft.ts); model and channel charges may apply. Never put keys in tool JSON or the browser.
2. Set the identity callback to `https://nuncio.persidian.com/api/keiki/identity` using the same shared secret. A valid request returns `{ "userId": null }`; conversations have no account privileges.
3. Register [nuncio_find_prospects](../keiki/search.json) and [nuncio_first_touch](../keiki/tool.json) via `POST /api/v1/developer/tools` with an agent-bound developer key. Use the [agent instructions](../keiki/instructions.md). The tools post to `/api/keiki/search` and `/api/keiki/research-and-draft` respectively.
4. Check unsigned and stale requests return 401 **after configuration**. [Verification](../src/lib/keiki.ts) uses `X-Keiki-Timestamp` (seconds for identity, milliseconds for tools) and `X-Keiki-Signature: sha256=<hex>` over `<timestamp>.<raw body>`, with a five-minute window. Tool calls use `{ input, context }`; context does not grant identity.
5. Record a real thread with an appropriate public profile: ask for prospects, inspect the evidence, select one, request a shorter draft and show the Monid receipt. Confirm edits do not trigger more lookups. Never send the draft automatically.

## Release checklist

- **Integration live December 21, 2026 (evening).** The nuncio agent is registered on Keiki through the partner deployments API with both tools and identity signing; signed search and draft verified against production with zero-cost Monid receipts; the dashboard test thread completed search → evidence → hook + source → draft verbatim → fact-check reminder. Two production fixes shipped the same day: `FLATKEY_MODEL` pinned to a non-reasoning model in the server environment, and the first-touch token budget raised (`fb0cfaf`). Remaining before the follow-up post: a real iMessage thread on the shared line (join code issued per agent — see the status note above), then record that thread.
- First post [published December 21, 2026](https://x.com/persidiandotcom/status/2134836531693031929) with the narrated launch film attached natively, tagging `@onkeiki` and `@MonidHQ`. The narrated film is a promotional cut of the same product surfaces; the bit-identical sample recording remains at the production URL above, and the live Monid check is documented separately in this file.
- [Submission form](https://forms.gle/uPD9ynYhXwpuWFUZ7) submitted December 21, 2026 — confirmation "Your response has been recorded". The form carries the contest-branch link. The announced December 19 midnight PT deadline had passed; the form was still open, but an open form is not confirmation of late eligibility.
- Follow-up post [published December 21, 2026](https://x.com/persidiandotcom/status/2135104193870565508) as a quote of the first post, with a produced 29-second vertical film of the live conversation. The film's prospect data, hook and draft are verbatim production output captured the same day; message shapes follow the agent instructions. The copy was trimmed to fit the 280-character limit; the substance is unchanged. Note: the film invites the public to text the shared line, which spends free-tier Monid quota per lookup.
- The remaining unverified surface is a personal iMessage thread from a real phone (shared line +1 (779) 625-1378, join code K-HPE8U2). The film shows the real conversation flow; a phone-recorded thread would be additive proof, not a launch blocker.

## X campaign · December 2026

A multi-post campaign from [@persidiandotcom](https://x.com/persidiandotcom) proving the proposition in public during the judging window.

| Post | Status |
| --- | --- |
| Launch quote-repost | [Published](https://x.com/persidiandotcom/status/2135104193870565508) — produced film attached, verified playing |
| Post 1: quote-post of [Monid's viral LinkedIn API announcement](https://x.com/MonidHQ/status/2133274442000486586) (6.4k likes) | [Published](https://x.com/persidiandotcom/status/2135148175077884391) — positions nuncio as the completion of the free-data thesis |
| Post 3: honest-zero open line | [Published](https://x.com/persidiandotcom/status/2135241376447255015) — verified against the live dashboard ("No conversations yet") minutes before posting; compressed to fit 280 ("honest representatives, honest numbers"); "operator #1" scarcity |
| Post 2: DM roast callout | Drafted — rewrites volunteered cold DMs with real research; artifacts in house style with the footer "$0.00 · an agent drafted this · you check the facts · you hit send" |

**Theater mechanics:** nuncio researches and drafts real outreach to mid-tier operators (2k–50k followers) whose audiences match the ICP; the artifact is posted before sending, the reply is the content. Whale-tier swings (@dvassallo and peers) get the modality ladder's top rung — a representative video. Tier-2 verified list: dvassallo, dagorenouf, marc_louvion, Suhail, hnshah, swyx. Vassallo's LinkedIn headline is literally "Working for myself" — the campaign thesis in his own words.

**Video infrastructure (2026-12-21):** HeyGen retired the v1/v2 API surface; `src/lib/heygen.ts` migrated to `/v3/videos` (generation), `/v3/videos/{id}` (polling), `/v3/video-translations` (`6fc6843`). Generation prefers the Avatar 6 Turbo engine, stepping down to Avatar IV then III when a look rejects the newer engine. Measured cost on Avatar 6 Turbo ≈ $2.60/min — a 40-second artifact ≈ $1.75 against a ~$32 wallet.

**Representative decision (2026-12-21):** no stock personas (the configured avatar was a stock middle-aged persona — rejected), no founder face (user decision), and no stock-photo faces (licenses don't cover animating a real person's likeness). The representative is a **synthetic persona generated by HeyGen's `type: prompt` avatar API** — synthetic by construction, a reusable brand asset, with character-consistency machinery (`avatar_id` references) for future looks. A photo-avatar fidelity test of the pipeline (public GitHub photo → Avatar 6 Turbo render, 8.9s ≈ $0.35) validated likeness and script-aware motion end-to-end before the decision was made; the test avatar is not used for outreach.

**Latency fix shipped in the same push:** the Monid enrich endpoint takes 16–18s while the chain's timeout was 12s — every fresh first-touch lookup failed in production. Timeout raised to 30s (`6fc6843`).

**The envoy voice (2026-12-22):** the representative persona is **Kit** (HeyGen `type: prompt` synthetic avatar `af211c265d38ac5e8d6c18a03e846423`, voice "Keanu" `80f988d41e454baa8d20e0e0ddfe050d`, Avatar 6 Turbo). Kit speaks in the brand's own lore rather than SaaS copy: a nuncio is a diplomatic envoy — one who *carries* messages, never owns them. The system:

- **The envoy's code** — three articles, repeated verbatim across videos, artifact footers and posts: **disclose first** ("I'm an envoy, not the sender — and I say so first"), **carry faithfully** (checked facts, exact receipts), **never send** (only principals send).
- **Vocabulary** — "envoy" not representative, "credentials" not research (the evidence chain is a letter of credence, a ritual not surveillance), "the principal" for the sender, "the access ritual" for the enemy. At most three signature terms per artifact; lore seasons, never drowns.
- **Signature move** — a small ceremonial nod on the disclosure line, repeated in every video (`motion_prompt` directed).
- **Cadence** — diplomatic, measured, short declaratives; the sound of someone with no pressure to apply.
- **Voss-derived principles, adopted selectively:** the disclosure is an accusation audit (names "AI spam" before the recipient can); the easy-out close ("if this lands wrong, delete it — no one follows up — that's the code too") extends agency ethics to the recipient and ends every first touch; credentials aim for "that's right" recognition (facts the recipient wrote themselves), never flattery ("you're right"); the calm late-night cadence is deliberate. **Rejected:** labeling/mirroring grammar ("it seems like…") — strip-mined by a decade of SDRs and mocked by exactly this audience; negotiation grammar in one-way artifacts; anything that simulates empathy rather than demonstrating it. Mirroring belongs to the reply-handling layer, a product note for later.
- **Artifact economics (house rule):** theater videos target 15–22 seconds (~$0.65–1.00 on Turbo), one idea per video, facts over adjectives, no self-narration. Video is the exception modality — public artifacts, never private DM blasts (spam economics + account risk + brand contradiction). Reusable evergreen demos amortize production across many posts.

This entry is separate from [Keiki × Maritime](./KEIKI_MARITIME.md). References: [Keiki developer API](https://onkeiki.com/docs/developer-api) · [Monid free LinkedIn tools](https://monid.ai/lp/free-linkedin-api).
