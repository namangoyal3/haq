// Haq — the generate endpoint. Validate at the boundary, generate, return a typed envelope. Never leak HTML.

import { GenerateRequestSchema } from "@/lib/schema";
import { generate } from "@/lib/genai";
import type { GenerateRequest, GenerateResponse } from "@/types/contract";

export const maxDuration = 60;

const json = (body: GenerateResponse, status = 200) => Response.json(body, { status });

export async function POST(request: Request): Promise<Response> {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: "Request body must be valid JSON." }, 400);
    }

    const parsed = GenerateRequestSchema.safeParse(body);
    if (!parsed.success) {
      const issues = parsed.error.issues
        .slice(0, 5)
        .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
        .join("; ");
      return json({ ok: false, error: `Invalid request: ${issues}` }, 400);
    }

    const { result, source, notes, fellBackFromLive } = await generate(parsed.data as GenerateRequest);
    return json({ ok: true, source, result, notes, fellBackFromLive });
  } catch (e) {
    return json({ ok: false, error: e instanceof Error ? e.message : "Unexpected error." }, 500);
  }
}
