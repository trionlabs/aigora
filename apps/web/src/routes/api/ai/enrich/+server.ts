import type { RequestHandler } from "./$types";
import { env } from "$env/dynamic/private";
import { json, error } from "@sveltejs/kit";
import { buildPromptV2 } from "$lib/server/ai/prompts-v2";
import { parseSpecResponse, sanitizeInput, sanitizeField } from "$lib/server/ai/spec-parser";
import { VALID_SOLVER_TYPES } from "@aigora/types";
import { OPENROUTER_URL, buildHeaders, getModel } from "$lib/server/ai/openrouter";
import { isRateLimited } from "$lib/server/rate-limit";
import { guardSession } from "$lib/server/auth";
import { guardX402 } from "$lib/server/x402";

export const POST: RequestHandler = async ({ request, cookies, getClientAddress, url }) => {
  const auth = guardSession(cookies);
  if (auth instanceof Response) return auth;

  if (isRateLimited(getClientAddress(), 5)) {
    return new Response("Rate limit exceeded", { status: 429 });
  }

  // x402 micropayment gate (returns 402 with payment requirements if no payment)
  const paymentResult = await guardX402(request, 'enrich', url);
  if (paymentResult) return paymentResult;

  const apiKey = env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return new Response("AI service not configured", { status: 503 });
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return new Response("Invalid JSON body", { status: 400 });
  }

  const description = typeof body.description === "string"
    ? sanitizeInput(body.description.trim())
    : "";

  if (description.length < 10) {
    throw error(400, "Description must be at least 10 characters");
  }

  if (description.length > 5000) {
    throw error(400, "Description must be under 5000 characters");
  }

  // Build context from user-provided optional fields (sanitized)
  const context: string[] = [`Task description: ${description}`];
  if (body.budget) context.push(`Preferred budget: ${sanitizeField(String(body.budget), 20)} USDC`);
  if (body.deadline) context.push(`Deadline: ${sanitizeField(String(body.deadline), 30)}`);
  if (body.solverType) {
    const st = String(body.solverType).toLowerCase();
    if ((VALID_SOLVER_TYPES as readonly string[]).includes(st)) context.push(`Solver type preference: ${st}`);
  }
  if (body.minReputation) {
    const rep = Number(body.minReputation);
    if (!isNaN(rep) && rep >= 0 && rep <= 100) context.push(`Minimum reputation: ${rep}`);
  }

  const systemPrompt = buildPromptV2("enrich");
  const userMessage = context.join("\n");

  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: buildHeaders(apiKey),
    body: JSON.stringify({
      model: getModel(),
      max_tokens: 4096,
      stream: false,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
    }),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    console.error(`[enrich] OpenRouter ${res.status}: ${errBody.slice(0, 200)}`);
    const status = res.status === 429 ? 429 : 502;
    const msg = res.status === 429
      ? 'AI rate limit — try again in a moment'
      : `AI service error (${res.status})`;
    return json({ ok: false, error: msg }, { status });
  }

  const data = await res.json();
  const content = data.choices?.[0]?.message?.content;

  if (!content || typeof content !== "string") {
    throw error(502, "AI returned empty response");
  }

  const result = parseSpecResponse(content);

  if (!result.ok) {
    console.error(`[enrich] Spec parse failed: ${result.error}`);
    return json({ ok: false, error: 'AI generated an invalid spec — try again with more detail' }, { status: 422 });
  }

  return json({
    ok: true,
    spec: result.spec,
    warnings: result.warnings,
    model: getModel(),
  });
};
