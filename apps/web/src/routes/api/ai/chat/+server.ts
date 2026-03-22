import type { RequestHandler } from "./$types";
import { env } from "$env/dynamic/private";
import { buildPromptV2 } from "$lib/server/ai/prompts-v2";
import { sanitizeInput } from "$lib/server/ai/spec-parser";
import {
  OPENROUTER_URL,
  buildHeaders,
  getModel,
  sanitizeMessages,
} from "$lib/server/ai/openrouter";
import { isRateLimited } from "$lib/server/rate-limit";
import { requireSession } from "$lib/server/auth";

export const POST: RequestHandler = async ({ request, cookies, getClientAddress }) => {
  if (!requireSession(cookies)) {
    return new Response("Authentication required", { status: 401 });
  }

  if (isRateLimited(getClientAddress(), 10)) {
    return new Response("Rate limit exceeded", { status: 429 });
  }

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

  const messages = sanitizeMessages(body.messages);
  if (!messages) {
    return new Response("Invalid messages format", { status: 400 });
  }

  // Sanitize all messages to prevent prompt injection
  const sanitizedMessages = messages.map(msg => ({
    ...msg,
    content: sanitizeInput(msg.content),
  }));

  // Use edit mode if draft is present, otherwise conversational
  const hasDraft = body.draft && typeof body.draft === 'object' && body.draft.title;
  const systemPrompt = hasDraft
    ? buildPromptV2('edit', body.draft)
    : buildPromptV2('chat');

  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: buildHeaders(apiKey),
    body: JSON.stringify({
      model: getModel(),
      max_tokens: 4096,
      stream: true,
      messages: [
        { role: "system", content: systemPrompt },
        ...sanitizedMessages,
      ],
    }),
  });

  if (!res.ok) {
    const status = res.status === 429 ? 429 : 502;
    return new Response("AI service temporarily unavailable", { status });
  }

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  const stream = new ReadableStream({
    async start(controller) {
      const reader = res.body!.getReader();

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) {
            controller.enqueue(encoder.encode("data: [DONE]\n\n"));
            controller.close();
            break;
          }

          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split("\n");

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              const data = line.slice(6).trim();
              if (data === "[DONE]") {
                controller.enqueue(encoder.encode("data: [DONE]\n\n"));
                continue;
              }
              try {
                const parsed = JSON.parse(data);
                const delta = parsed.choices?.[0]?.delta?.content;
                if (delta) {
                  controller.enqueue(
                    encoder.encode(`data: ${JSON.stringify({ text: delta })}\n\n`)
                  );
                }
              } catch {
                // Skip non-JSON SSE lines
              }
            }
          }
        }
      } catch (e) {
        controller.error(e);
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
};
