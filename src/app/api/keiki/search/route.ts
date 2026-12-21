import { NextRequest } from "next/server";
import { handleTool } from "@/lib/keiki-tools";

export const runtime = "nodejs";

/**
 * Keiki tool webhook — `nuncio_find_prospects`. Signed entry point only;
 * the signed request path lives in src/lib/keiki-tools.ts.
 */
export async function POST(request: NextRequest) {
  return handleTool(request, "search");
}
