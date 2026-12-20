/**
 * Keiki webhook verification — signed callbacks for the identity and tool
 * endpoints under /api/keiki/.
 *
 * Signature scheme (official): X-Keiki-Timestamp + X-Keiki-Signature
 * (`sha256=<hex>`) over `${timestamp}.${rawBody}`. Identity timestamps are
 * seconds; tool-call timestamps are milliseconds. A 5-minute skew window
 * applies to both. Verification runs on the raw body, before any parsing.
 */

import { createHmac, timingSafeEqual } from "node:crypto";

export const KEIKI_MAX_BODY_BYTES = 16 * 1024;
const MAX_SKEW_MS = 300_000;
const MIN_SECRET_LENGTH = 16;

export type KeikiSignedKind = "identity" | "tool";

/** Fail closed when the secret is absent or too short. */
export function keikiSecret(): string | null {
  const secret = process.env.KEIKI_IDENTITY_SECRET;
  return secret && secret.length >= MIN_SECRET_LENGTH ? secret : null;
}

/** Raw request body as bytes, capped while reading; null when over the cap. */
export async function readRawBody(request: Request): Promise<Buffer | null> {
  const reader = request.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > KEIKI_MAX_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks, size);
}

export function verifyKeikiSignature(
  request: Request,
  rawBody: Buffer,
  kind: KeikiSignedKind,
  secret: string,
): boolean {
  const timestamp = request.headers.get("X-Keiki-Timestamp") ?? "";
  const signature = /^sha256=([0-9a-f]{64})$/.exec(
    request.headers.get("X-Keiki-Signature") ?? "",
  );
  if (!signature || !/^\d+$/.test(timestamp)) return false;
  const unit = kind === "identity" ? 1000 : 1;
  if (Math.abs(Date.now() - Number(timestamp) * unit) > MAX_SKEW_MS) return false;
  const expected = createHmac("sha256", secret)
    .update(`${timestamp}.`)
    .update(rawBody)
    .digest();
  return timingSafeEqual(expected, Buffer.from(signature[1], "hex"));
}
