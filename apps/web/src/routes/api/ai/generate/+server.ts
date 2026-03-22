import { json, error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { env } from "$env/dynamic/private";
import { buildSystemPrompt } from "$lib/server/ai/prompts";
import {
  OPENROUTER_URL,
  buildHeaders,
  getModel,
  sanitizeMessages,
  isValidCategory,
  MAX_MESSAGE_LENGTH,
} from "$lib/server/ai/openrouter";
import { isRateLimited } from "$lib/server/rate-limit";
import { requireSession } from "$lib/server/auth";

export const POST: RequestHandler = async ({ request, cookies, getClientAddress }) => {
  if (!requireSession(cookies)) {
    throw error(401, "Authentication required");
  }

  if (isRateLimited(getClientAddress(), 5)) {
    throw error(429, "Rate limit exceeded");
  }

  const apiKey = env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw error(503, "AI service not configured");
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    throw error(400, "Invalid JSON body");
  }

  const messages = sanitizeMessages(body.messages);
  if (!messages) {
    throw error(400, "Invalid messages format");
  }

  const category = isValidCategory(body.category) ? body.category : undefined;

  const systemPrompt =
    buildSystemPrompt(category) +
    `\n\nIMPORTANT: Based on the conversation so far, generate the FINAL task specification JSON. Output ONLY the JSON block wrapped in \`\`\`json ... \`\`\`. Do not ask more questions.`;

  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: buildHeaders(apiKey),
    body: JSON.stringify({
      model: getModel(),
      max_tokens: 4096,
      messages: [
        { role: "system", content: systemPrompt },
        ...messages.map((m) => ({
          role: m.role,
          content: m.content.slice(0, MAX_MESSAGE_LENGTH),
        })),
      ],
    }),
  });

  if (!res.ok) {
    throw error(502, "AI service temporarily unavailable");
  }

  const data = await res.json();
  const content = data.choices?.[0]?.message?.content || "";

  const jsonMatch = content.match(/```json\n([\s\S]*?)\n```/);
  if (!jsonMatch) {
    throw error(422, "AI did not generate a valid spec JSON");
  }

  try {
    const spec = JSON.parse(jsonMatch[1]);
    return json({ spec, rawResponse: content });
  } catch {
    throw error(422, "Generated JSON is invalid");
  }
};
