"use client";

import { useEffect, useRef, useState } from "react";
import { SCENE_DIRECTIONS, sceneBrief } from "@/lib/idea";
import type { SceneDirection } from "@/lib/idea";

/**
 * "Illustrate this scene" — a sender-directed, entirely local artwork handoff
 * for the Future dispatch. The scene brief is a private prompt the sender can
 * copy into their own image tool; the studio never calls a provider, uploads
 * or generates anything. An attached illustration lives only as an in-memory
 * data URL — it appears in the preview and print, never in the copied text.
 */

export const WALK_SCENE =
  "A child carrying library books crosses a former six-lane road in one short walk. The old traffic islands are now reading gardens.";

export type SceneState = {
  scene: string;
  direction: SceneDirection;
  /** In-memory data URL — kept out of the draft so no export stringifies it. */
  image: string;
  alt: string;
};

export const newScene = (example: boolean): SceneState => ({
  scene: example ? WALK_SCENE : "",
  direction: "future",
  image: "",
  alt: "",
});

/** Decode + downscale locally; rejects anything that isn't a usable raster. */
async function readSceneImage(file: File): Promise<string> {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || !file.size || file.size > 8 * 1024 * 1024) {
    throw new Error("Choose a PNG, JPEG or WebP up to 8 MB.");
  }
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("This image could not be opened. Choose another PNG, JPEG or WebP.");
  });
  try {
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("This image could not be opened. Try another file.");
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/webp", 0.91);
  } finally {
    bitmap.close();
  }
}

const inputClass =
  "w-full rounded-xl border border-cream-dark bg-white px-4 py-3 text-body-sm scroll-mt-24 transition-[color,background-color,border-color,opacity,box-shadow,transform]";

export function DispatchScene({
  scene,
  onChange,
  altError,
}: {
  scene: SceneState;
  onChange: (patch: Partial<SceneState>) => void;
  altError?: string;
}) {
  // Feedback is keyed to the brief it belonged to — editing the scene or
  // direction changes `brief`, which makes stale "copied" states expire.
  const [copyMark, setCopyMark] = useState<{ brief: string; ok: boolean } | null>(null);
  const [imgError, setImgError] = useState("");
  const briefRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const decodeReq = useRef(0);

  const brief = sceneBrief(scene.scene, scene.direction);
  const copyState = !copyMark || copyMark.brief !== brief ? "idle" : copyMark.ok ? "copied" : "failed";

  // Invalidate in-flight decodes on unmount (format switch / reset / navigation).
  useEffect(() => () => { decodeReq.current += 1; }, []);

  async function copyBrief() {
    try {
      await navigator.clipboard.writeText(brief);
      setCopyMark({ brief, ok: true });
    } catch {
      setCopyMark({ brief, ok: false });
      briefRef.current?.select();
    }
  }

  async function pickImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const req = ++decodeReq.current;
    setImgError("");
    try {
      const data = await readSceneImage(file);
      if (req !== decodeReq.current) return;
      onChange({ image: data, alt: "" });
    } catch (err) {
      if (req !== decodeReq.current) return;
      setImgError(err instanceof Error ? err.message : "This image could not be opened.");
    }
  }

  function removeImage() {
    decodeReq.current += 1; // any decode still running can no longer win
    setImgError("");
    onChange({ image: "", alt: "" });
  }

  return (
    <details className="group rounded-xl border border-cream-dark bg-white">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 min-h-[44px] [&::-webkit-details-marker]:hidden">
        <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0 text-ink" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
          <rect x="3" y="5" width="18" height="14" rx="1.5" />
          <path d="M3 15.5l4.5-4.5 4 4 3.5-3.5L21 16" />
          <circle cx="9" cy="9" r="1.6" />
        </svg>
        <span className="text-body-xs font-medium text-ink">Illustrate this scene</span>
        <span className="text-label-base text-ink-muted">
          {scene.image ? "Custom artwork added" : "Optional"}
        </span>
        <svg viewBox="0 0 12 12" className="ml-auto w-3 h-3 text-ink-muted transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
          <path d="M2.5 4.5L6 8l3.5-3.5" />
        </svg>
      </summary>

      <div className="space-y-6 border-t border-cream-dark px-4 py-4">
        <div>
          <label htmlFor="idea-scene" className="text-label-sm uppercase tracking-widest font-medium text-ink-muted block mb-1.5">
            What would the reader see?
          </label>
          <textarea
            id="idea-scene"
            rows={2}
            maxLength={420}
            value={scene.scene}
            onChange={(e) => onChange({ scene: e.target.value })}
            placeholder={WALK_SCENE}
            className={`${inputClass} ph-no-capture resize-y`}
          />
          <fieldset className="mt-3">
            <legend className="sr-only">Scene direction</legend>
            <div className="flex flex-wrap gap-2">
              {Object.entries(SCENE_DIRECTIONS).map(([id, d]) => {
                const selected = scene.direction === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onChange({ direction: id as SceneDirection })}
                    className={`rounded-lg border px-3 py-1.5 text-label-base transition-colors min-h-[44px] ${
                      selected
                        ? "border-accent/60 bg-accent-soft/60 text-ink font-medium"
                        : "border-cream-dark bg-white text-ink-muted hover:border-ink/20"
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          {brief && (
            <div className="mt-3">
              <label htmlFor="idea-scene-brief" className="text-label-sm uppercase tracking-widest font-medium text-ink-muted block mb-1.5">
                Your scene brief
              </label>
              <textarea
                id="idea-scene-brief"
                ref={briefRef}
                readOnly
                value={brief}
                rows={7}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full rounded-xl border border-cream-dark bg-cream-soft px-3 py-2 font-mono text-label-base text-ink resize-y"
              />
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <button
              type="button"
              onClick={copyBrief}
              disabled={!brief}
              className="rounded-xl border border-ink/15 text-ink px-4 py-2.5 text-body-xs font-medium hover:bg-white transition-colors min-h-[44px] disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Copy scene brief
            </button>
            <span aria-live="polite" className="text-label-base text-ink-muted">
              {copyState === "copied"
                ? "Copied — the brief only, not your reply."
                : copyState === "failed"
                  ? "Copy failed — select the brief above and copy it yourself."
                  : ""}
            </span>
          </div>
          <p className="mt-2 text-label-base text-ink-muted leading-snug">
            Only this brief is copied. Leave out names and private details.{" "}
            <a href="https://fuser.studio/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-accent">
              Open Fuser ↗
            </a>{" "}
            — paste into an image node, check the credit cost, then download a wide image. Nothing is uploaded here.
          </p>
        </div>

        <div>
          {!scene.image && (
            <label htmlFor="idea-scene-file" className="text-label-sm uppercase tracking-widest font-medium text-ink-muted block mb-1.5">
              Add an AI illustration
            </label>
          )}
          <input
            id="idea-scene-file"
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={pickImage}
            aria-label={scene.image ? "Replace AI illustration" : undefined}
            className={scene.image ? "hidden" : "block w-full text-body-xs text-ink-muted file:mr-3 file:rounded-lg file:border file:border-ink/15 file:bg-white file:px-3 file:py-2 file:text-label-base file:font-medium file:text-ink file:cursor-pointer hover:file:border-ink/30"}
          />
          {!scene.image && (
            <p className="mt-1.5 text-label-base text-ink-muted">PNG, JPEG or WebP · up to 8 MB</p>
          )}
          {imgError && (
            <p className="mt-1.5 text-label-sm text-warm flex items-center gap-1" role="alert">
              <svg viewBox="0 0 16 16" className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5">
                <circle cx="8" cy="8" r="6" />
                <path d="M8 5v3.5M8 10.5v.5" />
              </svg>
              {imgError}
            </p>
          )}
          {scene.image && (
            <div className="mt-3 space-y-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- local in-memory preview, never uploaded */}
              <img src={scene.image} alt="" className="block w-full max-h-40 rounded-lg border border-cream-dark object-contain bg-cream-soft" />
              <div>
                <label htmlFor="idea-scene-alt" className="text-label-sm uppercase tracking-widest font-medium text-ink-muted block mb-1.5">
                  Describe the illustration
                </label>
                <input
                  id="idea-scene-alt"
                  type="text"
                  maxLength={200}
                  value={scene.alt}
                  onChange={(e) => onChange({ alt: e.target.value })}
                  aria-invalid={!!altError}
                  aria-describedby={altError ? "idea-scene-alt-error" : undefined}
                  placeholder="What the picture shows, for readers who can't see it"
                  className={inputClass}
                />
                {altError && (
                  <p id="idea-scene-alt-error" className="mt-1.5 text-label-sm text-warm flex items-center gap-1" role="alert">
                    <svg viewBox="0 0 16 16" className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <circle cx="8" cy="8" r="6" />
                      <path d="M8 5v3.5M8 10.5v.5" />
                    </svg>
                    {altError}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="text-label-base font-medium text-accent hover:text-accent/80 transition-colors min-h-[44px] inline-flex items-center"
                >
                  Replace image
                </button>
                <button
                  type="button"
                  onClick={removeImage}
                  className="text-label-base text-ink-muted hover:text-ink transition-colors min-h-[44px]"
                >
                  Remove image
                </button>
              </div>
              <p className="text-label-base text-ink-muted leading-snug">
                The illustration is included in print and PDF, not in copied text.
              </p>
            </div>
          )}
        </div>
      </div>
    </details>
  );
}
