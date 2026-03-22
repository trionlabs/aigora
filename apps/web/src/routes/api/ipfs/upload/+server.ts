import { json, error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { env } from "$env/dynamic/private";

const MAX_BODY_SIZE = 512 * 1024; // 512 KB max spec size

export const POST: RequestHandler = async ({ request }) => {
  // Validate content-type
  const contentType = request.headers.get("content-type");
  if (!contentType?.includes("application/json")) {
    throw error(400, "Content-Type must be application/json");
  }

  // Check body size via content-length (defense in depth)
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > MAX_BODY_SIZE) {
    throw error(413, "Payload too large. Max 512 KB.");
  }

  let body: any;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_SIZE) {
      throw error(413, "Payload too large");
    }
    body = JSON.parse(text);
  } catch (e: any) {
    if (e.status) throw e; // re-throw SvelteKit errors
    throw error(400, "Invalid JSON body");
  }

  // Validate spec structure
  if (!body || typeof body !== "object") {
    throw error(400, "Body must be a JSON object");
  }
  if (!body.category || !body.description) {
    throw error(400, "Spec must have category and description");
  }

  const apiKey = env.PINATA_API_KEY;

  // Pinata upload
  if (apiKey) {
    const res = await fetch("https://api.pinata.cloud/pinning/pinJSONToIPFS", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        pinataContent: body,
        pinataMetadata: {
          name: `aigora-task-spec-${Date.now()}`,
        },
      }),
    });

    if (!res.ok) {
      throw error(502, "IPFS upload failed");
    }

    const data = await res.json();
    return json({ cid: `ipfs://${data.IpfsHash}` });
  }

  // Dev fallback: deterministic hash
  const content = JSON.stringify(body);
  const encoder = new TextEncoder();
  const data = encoder.encode(content);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");

  return json({ cid: `ipfs://Qm${hashHex.slice(0, 44)}` });
};
