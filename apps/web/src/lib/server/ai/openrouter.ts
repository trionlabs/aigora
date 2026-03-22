import { env } from "$env/dynamic/private";

export const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
export const MAX_MESSAGES = 20;
export const MAX_MESSAGE_LENGTH = 4000;
export const VALID_CATEGORIES = ["DataCollection", "ContentGeneration", "CodeReview", "DeFi"] as const;

export function getModel(): string {
  return env.OPENROUTER_MODEL || "qwen/qwen3-235b-a22b-2507";
}

export function buildHeaders(apiKey: string) {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiKey}`,
    "HTTP-Referer": "https://aigora.xyz",
    "X-Title": "Aigora Task Wizard",
  };
}

export function sanitizeMessages(
  messages: unknown
): Array<{ role: "user" | "assistant"; content: string }> | null {
  if (!Array.isArray(messages)) return null;
  if (messages.length > MAX_MESSAGES) return null;

  const sanitized: Array<{ role: "user" | "assistant"; content: string }> = [];
  for (const msg of messages) {
    if (!msg || typeof msg !== "object") return null;
    const role = (msg as any).role;
    const content = (msg as any).content;
    if (role !== "user" && role !== "assistant") return null;
    if (typeof content !== "string") return null;
    if (content.length > MAX_MESSAGE_LENGTH) return null;
    sanitized.push({ role, content });
  }
  return sanitized;
}

export function isValidCategory(cat: unknown): cat is string {
  return typeof cat === "string" && (VALID_CATEGORIES as readonly string[]).includes(cat);
}
