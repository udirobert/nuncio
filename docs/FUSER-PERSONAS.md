# Fuser persona batch (17 Nov 2026 — archived 21 Dec 2026)

Expiring Fuser trial credits spent on two synthetic persona portraits —
NO runtime Fuser dependency, no real person's likeness.

Archived 21 Dec 2026: the expanded sales-rep gallery was abandoned and the
assets moved out of `public/` to `.data/fuser-2026-11/` (gitignored).
Provenance preserved with original filenames:

- `originals/` — the whole former `public/fuser/` tree:
  `persona-{founder,engineer}.jpg` (896×1200 headshots),
  `persona-*-square.webp` (720² face-centred crops),
  `outreach-sample-idle.mp4`, `README.md` and `MANIFEST.md` as generated
- `experimental-gallery.patch` — the removed `FACES` entries
  (`founder`, `engineer`) from `src/components/landing/representative-scene.tsx`
- `local-representative-{,mia-}loop.mp4` — pre-swap local root copies;
  `public/` now holds the verified production versions

The founder/engineer FACES entries were removed; the gallery again shows
the three originals (Gabriel, Mia, Your photo). No runtime or avatar
registration remains — do not re-upload the stills to a provider.

Fuser is retained for visual storytelling instead: see
[docs/FUSER.md](./FUSER.md) for the manual illustration guide.
