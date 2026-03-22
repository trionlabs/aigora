import { json, error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { env } from "$env/dynamic/private";
import { buildSystemPrompt } from "$lib/server/ai/prompts";

export const POST: RequestHandler = async ({ request }) => {
  const apiKey = env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw error(500, "ANTHROPIC_API_KEY not configured");
  }

  const { messages, category } = await request.json();

  const systemPrompt =
    buildSystemPrompt(category) +
    `\n\nIMPORTANT: Based on the conversation so far, generate the FINAL task specification JSON. Output ONLY the JSON block wrapped in \`\`\`json ... \`\`\`. Do not ask more questions.`;

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 4096,
      system: systemPrompt,
      messages: messages.map((m: any) => ({
        role: m.role,
        content: m.content,
      })),
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw error(502, `Claude API error: ${err}`);
  }

  const data = await res.json();
  const content = data.content?.[0]?.text || "";

  // Extract JSON from the response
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
