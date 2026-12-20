import { NextRequest, NextResponse } from "next/server";
import { keikiSecret, readRawBody, verifyKeikiSignature } from "@/lib/keiki";

export const runtime = "nodejs";

/**
 * Keiki signed identity callback. Nuncio grants the Keiki conversation no
 * account privileges: a valid signed request always resolves to anonymous
 * ({ userId: null }), so downstream tools treat it as an unknown caller.
 */
export async function POST(request: NextRequest) {
  const secret = keikiSecret();
  if (!secret) {
    return NextResponse.json({ error: "Keiki integration not configured" }, { status: 503 });
  }

  const rawBody = await readRawBody(request);
  if (rawBody === null) {
    return NextResponse.json({ error: "Request body too large" }, { status: 413 });
  }
  if (!verifyKeikiSignature(request, rawBody, "identity", secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  try {
    JSON.parse(rawBody.toString("utf8"));
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  return NextResponse.json({ userId: null });
}
