# Roadmap

## Status

nuncio is in production. The core multi-agent pipeline — research → write → validate → render — is live with:
- Band multi-agent coordination
- TinyFish enrichment
- Claude/Featherless script generation
- ElevenLabs audio (soundscape, cinematic entrance)
- HeyGen video rendering
- Speechmatics captions
- Branded share pages
- Demo mode (`?demo=true`)

---

## Strategic Direction

See [Strategy](./STRATEGY.md) for positioning, evidence and decision criteria. This roadmap distinguishes proposed work from shipped features.

## Current Focus

### Contribution pilot — proposed, manual first

- [ ] Use existing research and review tools to prepare the [four treatments](./STRATEGY.md#first-experiment) with consenting participants. No new provider or automated distribution is needed for the first comparison.
- [x] Idea Studio (`/studio/idea`) supports attributed passages, three formats, a recipient preview, editorial review and text or print export in the browser. This does not start the field pilot.
- [ ] Record delivery, substantive responses, reuse requests, discomfort, sender time and direct cost by treatment. Don’t infer a meaningful reply from session telemetry.
- [ ] Decide whether to build a repeatable workflow only after comparing recipient value, trust and cost. Defer interactive exploration until there is demand.

### Recently completed
- **Playbook capture via voice overlay** — `VoiceOverlay` supports `campaign` and `playbook` modes; extraction prompts capture full `SenderPlaybook` + sender identity; studio persists to `/api/account/brief`.
- **Live scoreboard dashboard** — `ScoreboardCard` surfaces `GET /api/live/sessions` aggregates (start rate, booking clicks, median turns/duration, question-topic distribution).
- **UI consistency / Lottie loading pass** — replaced CSS/text loaders with `LottieIcon` across dashboard, studio, pricing, login, batch, share pages, and video captions/translate states.
- **LiveLink cost controls and error transparency**
  - Configurable live twin training credit costs (`NUNCIO_ANAM_AVATAR_TRAINING_CREDIT_COST`, `NUNCIO_ANAM_VOICE_TRAINING_CREDIT_COST`).
  - Server-side credit reservations for Anam avatar/voice training and live sessions (including anonymous shares via `getCreditSubject`).
  - Plain-language error surfacing in the UI for missing provider config, insufficient credits, unsupported Anam plans, and generic failures.
  - Non-pushy live twin cross-sell in recorded-video B2B mode with one-click delivery-mode switch.
- **Video customization refactor** — split monolithic `VideoCustomization` into `LiveTwinPanel`, `AvatarSelector`, and `VoiceSelector` while preserving shared audio state; fixed selection index drift when voices are deduplicated/sorted.

### Conversational SDR / LiveLink

In the existing implementation, LiveLink is the default when the pilot gate allows (`isLiveLinkAllowed`), with recorded video as its fallback. Provider posture (updated 2026-10): **Synthesia Interactive Avatars via customer-owned LiveKit is the primary live provider, Anam is the startup fallback, and Masky (`masky-embed`) is the third text-in/rendered-out fallback** (`NUNCIO_LIVE_PRIMARY_PROVIDER` defaults to `synthesia`); **HeyGen remains the default recorded-video layer** and the artifact fallback. Live stays gated by `NUNCIO_LIVELINK_ENABLED=true` and allowlisted workspaces/senders during validation. Production environment is configured for the Synthesia path (LiveKit trio, `SYNTHESIA_AVATAR_ID`, `NUNCIO_LIVE_WORKER_TOKEN`, `NUNCIO_SYNTHESIA_WORKER_ENABLED=true`) and the `nuncio-live-avatar` worker container runs on `nuncio-vultr`; Anam is configured and verified end-to-end locally. Real-browser two-person verification (`docs/E2E-VERIFICATION.md`) remains the immediate gate.

The next goal is not broad commercialization; it is to prove that an honest, disclosed AI twin of the sender increases qualified conversations and booked meetings enough to justify live-session cost and operational complexity (see STRATEGY falsification criteria).

#### LiveLink decision gate

- **Default:** `livelink` is the default delivery mode in studio, `/api/share`, and `/api/pipeline` when `isLiveLinkAllowed` passes; recorded HeyGen video remains the fallback inside the live link and the default when LiveLink is gated off or explicitly chosen (`deliveryMode: "video"`).
- **Experimental path:** Synthesia/LiveKit is the primary live path, Anam is the startup fallback, and Masky is the text-in/rendered-out fallback; LiveLink is gated by `NUNCIO_LIVELINK_ENABLED=true` and workspace/sender allowlists during validation.
- **Fallback:** provider startup failure falls back from Synthesia to Anam (and Masky when configured) only after confirmed cleanup; a failed live path preserves the recorded `/v/[id]` share experience when a video exists, or offers in-page human call request and scheduling actions so the recipient never hits a dead end.
- **Commercial posture:** do not call LiveLink a paid upsell until the pilot demonstrates conversion lift, acceptable latency, predictable cost per booked meeting, and safe playbook adherence.

#### Twin → human bridge (call requests)

First local slice is implemented: recipient-side `CallRequestPanel` on `/live/[id]` ("Request a call now" → pending → accepted → joined), owner-side `CallRequestsCard` on `/dashboard` (explicit expiring availability toggle + accept/decline + join), durable `CallRequestRecord` storage (file + Turso, versioned CAS), and a shared `LiveCallRoom` LiveKit component for both parties. Room presence — not acceptance — is "joined," now recorded server-side via a presence endpoint + signed LiveKit webhook feeding the frozen `call-connection` metrics module. Room lifecycle is hardened: accepts claim before creating unique rooms, terminal requests share one idempotent cleanup path, and reused twin rooms are protected while an accepted call is active. Owner notifications are **explicitly opt-in desktop alerts while the dashboard is open** (no prompt on mount, new pending requests alert once with no private context in the text, focus/visibility recovery, independent inbox/availability refresh errors, truthful "Last checked"); closed-tab push is still next (no Plow backend/push or phone-voice interface is known — both remain blocked, no generic webhook proxy invented). Spoken escalation ("Can I speak to the actual sender?" / scheduling requests) surfaces in-page hints that scroll to the existing request/scheduling controls — speech never sends a request, books a meeting, or shares a brief; the prospect confirms through the controls. Avatar startup/readiness/capabilities sit behind a provider-neutral adapter registry (Synthesia primary, Anam fallback after verified cleanup). Accepted calls may reuse the Synthesia LiveKit room; direct human calls never touch avatar credits. Scheduling is **implemented locally, unverified against real providers**: Cal.com/Calendly embed inside `/live/[id]` after explicit opt-in plus a signed single-workspace Cal.com webhook pilot (`BOOKING_CREATED/REQUESTED/RESCHEDULED/CANCELLED/REJECTED` → `ScheduledConversationRecord`, file + Turso; only provider-verified events show "Provider-confirmed").

Remaining for the pilot: live end-to-end verification (needs LiveKit project + `av_*` avatar + worker deploy — the hardening pass was **implemented without automated verification**, manual checklist in `docs/TESTING.md`), closed-tab push notifications, and real-provider scheduling verification (Cal.com event setup + webhook registration per `docs/DEPLOY.md`; real booking/reschedule/cancel delivery and a two-person call are still unverified).

#### LiveLink implementation plan

**Phase 0 — Stabilise the provider path**

- Confirm `/live/[id]`, `/api/live/session` provider routing, the `workers/live-avatar` LiveKit worker, webhook delivery, and required production secrets.
- ✅ Keep all live providers disabled by default behind the server-side `NUNCIO_LIVELINK_ENABLED` gate.
- ✅ Provider-neutral session routing is implemented: Synthesia primary, Anam after confirmed Synthesia cleanup, recorded `/v/[id]` as the artifact fallback.
- Keep the existing research → synthesis → Sender Playbook pipeline as the single source of context.

**Phase 1 — Make the experiment safe and measurable**

- ✅ Add server-side feature gating, workspace/sender allowlisting, and a five-minute browser-side maximum session duration.
- Implemented locally, pending live verification: worker idle timeout, recipient reconnect grace, expiry/cron room cleanup, call-request CAS, and confirmed-cleanup retries; duration-aware billing remains unresolved.
- ✅ Add client-side lifecycle analytics for requested, connected, ended, and failed sessions; durable server-side call-request presence metrics are implemented, provider-authoritative duration/outcome recording remains.
- ✅ The server-built live prompt explicitly identifies the avatar as AI and carries playbook constraints; continue live guardrail tuning.
- ✅ Add a mockable provider boundary and credit-safe tests; rerun the full suite after the hardening pass before pilot traffic.

**Phase 1.5 — Text-agent → live handoff** (implemented locally; unverified)

An owner-authorized bridge from the text SDR to the live link: `POST /api/agent/handoffs` (agent token bound to one explicit workspace via `NUNCIO_AGENT_WORKSPACE_ID`) mints a private invitation — a `livelink` share with only a `handoffId` marker plus a private `HandoffRecord` carrying a SHA-256-hashed bearer token and a bounded context summary (never transcripts or contact data). The invite travels as a `#handoff=` URL fragment, is exchanged for a host-only HttpOnly cookie, and is forwardable-but-not-identity-verified. Recipient endpoints (`GET /api/share/[id]`, live session, availability, call requests) require the cookie; the owner's session may bypass only while the invite is active — expiry/revoke denies everyone, so it actually protects the invite. The recipient lands on a "Choose how to continue" surface (twin / request-now / booking) instead of a bare player, and the owner inbox surfaces the handoff's "Text conversation context" before and during the call.

**Phase 2 — Run the pilot**

- Use one sender/avatar and 5–10 friendly or real prospects.
- Compare a HeyGen-only cohort with a HeyGen-plus-LiveLink cohort where practical.
- Measure video click → live-session start, session completion, qualified reply, booked meeting, p50/p95 response latency, fallback rate, and cost per booked meeting.
- Keep sessions short and capped; treat the pilot as a conversion experiment, not a scale launch.

**Phase 3 — Commercial decision**

Make LiveLink a premium feature only if it shows meaningful conversion lift, acceptable mobile/browser reliability, no material guardrail or likeness failures, and a cost per booked meeting that supports margin. Otherwise keep it as an internal/demo capability and continue improving the recorded HeyGen experience.

#### Pilot go/no-go criteria

- **Go:** measurable lift in qualified conversations or meetings, p95 turn latency that feels natural, predictable live cost, and zero critical playbook violations.
- **Hold:** promising engagement but insufficient sample size, high variance, or unresolved mobile/latency issues.
- **No-go:** no conversion lift, uncontrolled session spend, repeated hallucinations, or unacceptable consent/likeness risk.

After the gate passes, the account-specific video compositions below become supporting assets that the live agent can also show or reference during conversation.

### Strategic Account Videos

Recorded video can stand alone or serve as the LiveLink fallback. Audience: founders and small B2B teams pursuing high-value accounts, partnerships, investors, and other conversations where one thoughtful first message can change the relationship.

The product should not feel like another outbound sequence tool — and per STRATEGY's stop-doing list, never like a volume tool. It should feel like the fastest way to produce the account-specific video the sender would make manually if they had enough time.

- [x] Reposition landing page around high-value accounts, human review, and one-person-at-a-time quality
- [x] Reframe studio input around account, reason, review, and send
- [ ] Add visual proof inputs so videos can include sender-specific assets and recipient-specific context
- [ ] Build one polished account-film composition before adding format or template breadth
- [ ] Instrument the funnel from account added to reply or meeting outcome

### Visual Personalisation

The current vocal personalisation is stronger than the visual personalisation. The next product push should make each output look made for the recipient, not just sound like it was written for them.

Target composition:

1. **0-3s: target-specific hook** - recipient name, company, recent post, site, product, or relevant public signal.
2. **3-12s: why now** - a simple motion graphic that makes the reason for reaching out visible.
3. **12-22s: proof or offer** - sender product screenshot, result, customer proof, or relevant asset.
4. **22-30s: human close** - avatar or voice-led close with one clear next step.

Avatar remains useful, but it should be one ingredient in an account-specific film rather than the whole visual experience.

### Validation

Use London founder/operator access as a practical test bed before broadening the market.

- Pick two real products the team already wants to use nuncio for
- Choose 3-5 actual target accounts per product
- Produce current avatar-led videos and the new proof-first composition for the same accounts
- Show or send them to relevant founders, operators, and sales leads
- Ask which version feels actually made for them, whether they would send it, and what looks generic
- Treat repeat usage as the core signal: would they create another account-specific video without prompting?

---

## Next Steps

### Reconnect mode experiment (consumer wedge)

Single-brand-with-mode consumer wedge: the same nuncio engine powers both founder-led outreach and personal reconnection cards. The consumer mode is a lower-stakes, high-emotion top-of-funnel surface that stress-tests the honest-twin mechanics (S2) and the recipient→sender viral loop (S6) without diluting the B2B positioning. Default homepage stays founder-first; `?mode=reconnect` and a future `/reconnect` path carry the consumer variant.

**Engineering status:**
- [x] `?mode=reconnect` landing and studio copy pass
- [x] Reconnect intents (`long_overdue`, `just_because`, `celebrate_milestone`, `reach_out`, `memory_lane`) and `claude.ts` reconnect rubrics
- [x] `angle-picker` copy softened for personal context
- [x] `personalMemory` guard enforced end-to-end (required in studio, passed through `PipelineInput`, weighted in `generateScript` prompt)
- [ ] Share / live page CTAs adapted for friends ("Let's catch up" / "Send one back" / "Reply")
- [ ] Default video customization to sender's cloned voice + photo avatar in reconnect mode
- [ ] `/reconnect` dedicated route and onboarding path
- [ ] Reconnect funnel analytics: `card_created`, `card_sent`, `recipient_watch_through`, `recipient_reply`, `recipient_signup`, `consumer_to_business_card`

**Go / no-go metrics (30-day experiment):**
- **Go:** `recipient signups / cards sent` > 8% within 14 days AND `consumer users who later create a B2B card / consumer signups` > 5% within 30 days.
- **Hold:** either metric is in the 5–8% / 2–5% range — iterate copy and onboarding, but do not expand.
- **Kill:** `recipient signups / cards sent` < 5% or `consumer → B2B card` < 2% — close the consumer path and keep nuncio founder-first.

---

The following phase numbers refer to the [original LiveLink plan](./STRATEGY.md#historical-context-livelink-first), not the contribution pilot.

### STRATEGY Phase 1 — commit and instrument
1. ~~**Live-link-first defaults**~~ ✅ — studio + `/api/share` + `/api/pipeline` default to livelink when the pilot allows; explicit `video` always respected; recorded video remains the fallback inside the live link
2. ~~**Live-session instrumentation**~~ ✅ — started, turns, question topics (classified labels only, never raw transcript), booking event, drop-off marker persisted as `LiveSessionRecord.metrics`; 15s heartbeats + terminal sync via `/api/live/sync`; read path `GET /api/live/sessions`
3. **LiveLink experiment controls** — allowlist, capped/idle sessions, provider startup fallback, recorded-video fallback, call-request lifecycle cleanup, and provider-neutral error surfacing are implemented; live-provider verification, owner push notifications, and scheduling remain
4. **Guardrails and booking integration** — hard constraints, explicit AI disclosure (S2: disclosure as a feature), fallback answers, calendar booking (booking-link field + on-page CTA + prompt guidance shipped; guardrail tuning continues in Phase 2)
5. **Reply-to-live escalation** — the server-side handoff/invite primitive (`POST /api/agent/handoffs` and `/api/agent/live-invite`) is shipped and tested; remaining work is wiring outbound email reply flows (`/api/webhook/resend` → `/api/agent/reply-webhook`) to automatically issue and send `#handoff=` live links instead of static follow-up

### STRATEGY Phase 2 — ten founders, hand-served
6. ~~**Playbook capture**~~ ✅ — `VoiceOverlay` now supports `campaign` and `playbook` modes; extraction prompts capture sender identity + `SenderPlaybook` fields (`offer`, `wants`, `wiggleRoom`, `constraints`, `bookingUrl`, `senderBusiness`, `senderBrand`, `senderPersonality`, `senderAudience`, `senderOffer`, `senderProofPoints`); studio applies and persists them via `/api/account/brief`.
7. **LiveLink pilot** — one sender/avatar (Synthesia primary, Anam fallback), 5–10 prospects, explicit AI disclosure, short capped sessions, call-request bridge to the real sender when available, HeyGen-only comparison where practical
8. ~~**Outcome tracking**~~ ✅ — lifecycle events already emitted (`live_session_*`, `booking_clicked`, `video_watch_through`); new `ScoreboardCard` on `/dashboard` surfaces start rate, booking clicks, median turns/duration, and question-topic distribution from `GET /api/live/sessions`.
9. **Pre-send review** — research, hook, script, and visual plan reviewable before credits are spent

### STRATEGY Phase 3 — positioning rewrite (parallel)
10. ~~**Share-page viral loop**~~ ✅ — `/v/[id]` CTA rewritten as recipient→sender signup loop (`?ref=share-{id}-cta{a|b}`, header carries the same variant); live-page footer carries `?ref=live-${id}`; landing captures `ref` via `trackViralLanding` **and now persists it**: localStorage first-touch (30-day) → `/api/account/attribution` → `WorkspaceAccount.referredBy`, with `signed_up` / `referred_signup` events. Referrals-converted is measurable at last; teardown + K-factor worksheet in `docs/VIRAL-LOOP.md`.
11. ~~**Honest-twin framing & share-page trust signals**~~ ✅ — "AI-powered · personalised video" killed across studio badge, landing, metadata, share/live pages; disclosure worn as a badge ("disclosed, never disguised"); `src/lib/representative.ts` enforces `self` vs `persona` disclosure; `src/lib/sender-proof.ts` + `SenderTrustBadge` snapshot sender photo, company logo, and "what can your representative answer" onto `/v/[id]` and `/live/[id]`
12. ~~**Value-metric experiment**~~ ✅ (copy anchor) — pricing anchored to meetings booked / twin first touches; "we never charge for more sends". Remaining: report meetings booked per workspace once booking data accumulates

### Artifact quality (supports recorded fallback)
13. **Visual proof brief** — collect 1–3 sender assets: product screenshot, logo, proof point, case study, deck slide, or relevant URL
14. **Proof-first render path** — one reusable composition combining recipient research, sender asset, motion graphic, and avatar close
15. **LinkedIn-first format** — optimise one aspect ratio and playback context before expanding
16. **Playbook templates** — opinionated flows: investor intro, strategic customer, partnership, recruiting, founder-to-founder

### Lower Priority
1. **Persistent magic links** — move from in-memory to Turso/file storage
2. **One video player** — unify `/v/[id]` and `VideoPlayer` components
3. **Multi-language delivery** — auto-detect target language, offer in studio UI (kept: amplifies presence, not volume)
4. **Credit spend transparency** — show credits spent this session on the ready screen; replace token-start reservation with duration-aware live usage reconciliation before commercialization

### Suggested immediate next steps
1. **Run the two-person browser verification (`docs/E2E-VERIFICATION.md`)** — verify the Synthesia/LiveKit and Anam live paths, mic check, playbook guardrails, call-request human takeover, and booking on a real second device.
2. **Update Week 1 of `docs/KEIKI_MARITIME.md`** — record the first real artifacts sent, live sessions started, and baseline user metrics toward the 1,000-user Dec 1 goal.
3. **Wire email reply → live-invite escalation** — connect Resend inbound reply classification (`/api/webhook/resend`) to the shipped `/api/agent/live-invite` / handoff primitive so interested/question replies automatically deliver a live conversation link.
4. **Ship the ChatGPT / MCP directory submission (`docs/CONNECT.md`)** — `NUNCIO_SUPPORT_EMAIL` (`hello@persidian.com`) and `NUNCIO_ANALYTICS_SALT` are set in prod, `plansUrl` points to the checkout-free view; run the 15-prompt intent eval (`docs/EVAL.md`).
5. **Pre-send review & visual proof brief** — collect 1–3 sender assets (screenshot, logo, proof point, case study, deck slide) and let users review the visual plan before credits are spent.

---

## Known Constraints

- **HeyGen generation time:** 60–180 seconds per video
- **LiveLink:** Anam session minutes and concurrency are metered; token creation is not a reliable proxy for actual session cost until lifecycle reconciliation is implemented
- **TinyFish login walls:** Some profiles require authentication
- **In-memory magic link tokens:** Single-instance limitation

---

## ChatGPT / MCP distribution wedge

`research_and_draft` is live (`/api/mcp` JSON-RPC stub + REST wedge, annotations
set), `/privacy` + `/support` are published and advertised by the descriptor, and
the usage-only scoreboard is instrumented (`mcp_connect`, `mcp_tool_call`,
mapping in `docs/CHATGPT_PLUGIN_PLAYBOOK.md`). Before submission:

1. Set `NUNCIO_SUPPORT_EMAIL` and `NUNCIO_ANALYTICS_SALT` in production
   (`docs/DEPLOY.md`).
2. Run the 15-prompt intent QA in `docs/EVAL.md`, scoring selection off our own
   telemetry.
3. Decide the plans-surface question: `plansUrl` currently points at `/pricing`,
   which carries live checkout buttons (flagged in `docs/CONNECT.md`).
4. Build the three PostHog insights (connects / calls per week / returning ids)
   and watch which queries get recommended mid-conversation, then narrow tools
   for that slot.

## Still to do

### Redis-backed rate limiter deployment
The rate limiter (`src/lib/rate-limit.ts`) now supports Redis for cross-instance, restart-safe rate limiting. It is currently deployed in code but **not enabled in production**:
- Set `NUNCIO_RATE_LIMIT_STORE=redis` in production environment variables
- Provide a real `REDIS_URL` (e.g., Upstash / Redis Cloud)
- Redeploy and verify `/api/*` routes still enforce limits correctly


---

## Icebox (Out of Scope)

- Real-time streaming video generation
- On-device voice cloning
- Video personalization with target's face/voice (deepfake — explicitly out)
- General-purpose motion graphics editor
- Broad template marketplace
- Browser extension
