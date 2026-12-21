# Fuser — manual illustration for Idea Studio dispatches

**Project decision: stay on Fuser Free.** Use it for non-commercial visual
experiments only. Do not plan around a subscription, paid credits, video
generation or API access. For production, use nuncio's built-in illustrations
or artwork independently cleared for commercial use.

Fuser is kept for visual storytelling: a sender can illustrate their
**Future dispatch** with artwork they make themselves. The studio only ever
produces a *scene brief* (text) and accepts a *local image file* — it never
calls Fuser, embeds it or uploads anything. There is no runtime dependency.

## The manual flow

1. In `/studio/idea`, choose **Future dispatch**, open **"Illustrate this
   scene"**, describe the scene and pick a direction; copy the brief.
2. In Fuser ([quick start](https://docs.fuser.studio/docs/interface/quick-start)):
   add a Text node, paste the brief, feed it to an image node — e.g.
   [minimax-h3-image](https://docs.fuser.studio/docs/nodes/image/minimax-h3-image)
   supports 21:9 and WebP. Check the quoted credit cost *before* running.
3. Download the image, then attach it in the same panel (PNG/JPEG/WebP, ≤8 MB)
   with a one-line description for readers.

Worked example (the fictional walkable-city piece): a before/after contrast —
waiting at a six-lane crossing today vs. a child carrying library books
across the same road as a reading garden in 2030. The paper keeps the
headline, source and sender credit *outside* the art; the image itself is
always captioned "AI illustration · imagined scene".

## Cost and rights — read before spending

- [Billing](https://docs.fuser.studio/docs/interface/billing) ·
  [pricing](https://fuser.studio/pricing): monthly plans — $5 Starter
  (commercial image+video), $25 Creator (adds API & SDK). Annual rates are
  displayed differently; confirm on the page.
- [Terms](https://fuser.studio/legal/terms): commercial use requires a paid
  plan or paid credits; free/trial/promo output is generally non-commercial
  until a paid subscription. Accounts from before 5 Nov 2026 are subject to
  notice; model-specific terms still apply. **No assumed clearance for the
  legacy trial assets** archived under `.data/fuser-2026-11/`.
- [Privacy FAQ](https://fuser.studio/legal/privacy-faq): private
  projects are not secret file URLs; some providers carry training
  exceptions. Put no recipient details, names or private material in a brief.

## Paid API reference (out of scope)

Server-side generation would use the
[SDK](https://docs.fuser.studio/docs/api/sdk) with an
[isolated canvas](https://docs.fuser.studio/docs/api/guides/reuse-a-canvas),
a `dryRun` quote plus explicit human approval before any run, `maxCredits`
as a bound on the quote (never a guessed charge), rejection of guessed or unpriced
nodes, idempotency keys, and `run_get`'s `chargedCredits` for the final
figure. None of this exists in the codebase today.
