import { json, error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { env } from "$env/dynamic/private";
import { isRateLimited } from "$lib/server/rate-limit";
import { guardSession } from "$lib/server/auth";
import { supabaseAdmin } from "$lib/server/supabase.server";
import { ALL_VALID_CATEGORIES, VALID_SOLVER_TYPES } from "@aigora/types";

const MAX_BODY_SIZE = 512 * 1024; // 512 KB max spec size

export const POST: RequestHandler = async ({ request, cookies, getClientAddress }) => {
  const auth = guardSession(cookies);
  if (auth instanceof Response) return auth;

  if (isRateLimited(getClientAddress(), 5)) {
    throw error(429, "Rate limit exceeded");
  }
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

  // Validate spec structure (supports v1 and v2)
  if (!body || typeof body !== "object") {
    throw error(400, "Body must be a JSON object");
  }

  // Lightweight document types (proposals, feedback, deliverables)
  const docType = body.type;
  if (docType === "proposal" || docType === "feedback" || docType === "deliverable") {
    if (!body.text || typeof body.text !== "string" || body.text.length < 10) {
      throw error(400, `${docType} text must be at least 10 characters`);
    }
    // Skip TaskSpecV2 validation — proceed to upload
  } else if (docType === "checklist-review") {
    // ChecklistReview document validation
    if (typeof body.taskId !== "number") {
      throw error(400, "checklist-review must have a numeric taskId");
    }
    if (!Array.isArray(body.items) || body.items.length === 0) {
      throw error(400, "checklist-review must have at least one item");
    }
    if (!["approve", "revision", "dispute"].includes(body.decision)) {
      throw error(400, "checklist-review decision must be approve, revision, or dispute");
    }
    if (typeof body.weightedScore !== "number" || body.weightedScore < 0 || body.weightedScore > 100) {
      throw error(400, "checklist-review weightedScore must be 0-100");
    }
    // Auth-Z: only task poster can upload checklist reviews
    if (supabaseAdmin) {
      const { data: task } = await (supabaseAdmin as any)
        .from("tasks")
        .select("poster")
        .eq("id", body.taskId)
        .maybeSingle();
      if (!task || task.poster !== auth.address.toLowerCase()) {
        throw error(403, "Only the task poster can upload checklist reviews");
      }
    }
    // Skip TaskSpecV2 validation — proceed to upload
  } else if (docType === "work-submission") {
    // WorkSubmission document validation
    if (!Array.isArray(body.deliverables) || body.deliverables.length === 0) {
      throw error(400, "work-submission must have at least one deliverable");
    }
    for (const d of body.deliverables) {
      if (!d?.deliverableId || !d?.content || typeof d.content !== "string") {
        throw error(400, "Each deliverable must have deliverableId and content");
      }
    }
    // Skip TaskSpecV2 validation — proceed to upload
  } else {
    const isV2 = body.specVersion === 2;
    if (isV2) {
      // Required fields
      if (!body.title || typeof body.title !== "string" || body.title.length < 3) {
        throw error(400, "Title must be at least 3 characters");
      }
      if (!body.description || typeof body.description !== "string" || body.description.length < 10) {
        throw error(400, "Description must be at least 10 characters");
      }
      if (body.description.length > 5000) {
        throw error(400, "Description must be under 5000 characters");
      }
      if (!Array.isArray(body.deliverables) || body.deliverables.length === 0) {
        throw error(400, "At least one deliverable is required");
      }
      // Validate deliverables have required fields
      for (const d of body.deliverables) {
        if (!d || typeof d !== "object" || !d.id || !d.title) {
          throw error(400, "Each deliverable must have an id and title");
        }
      }
      // Validate checklist weights if present
      if (Array.isArray(body.checklist) && body.checklist.length > 0) {
        const totalWeight = body.checklist.reduce((s: number, i: any) => s + (Number(i.weight) || 0), 0);
        if (totalWeight < 0.9 || totalWeight > 1.1) {
          throw error(400, `Checklist weights must sum to ~1.0, got ${totalWeight.toFixed(2)}`);
        }
      }
      // Validate category (uses canonical list from @aigora/types)
      if (body.category && !ALL_VALID_CATEGORIES.includes(body.category)) {
        throw error(400, `Invalid category: ${String(body.category).slice(0, 50)}`);
      }
      // Validate solverType
      if (body.solverType && !(VALID_SOLVER_TYPES as readonly string[]).includes(body.solverType)) {
        throw error(400, "Invalid solverType");
      }
    } else {
      if (!body.category || !body.description) {
        throw error(400, "Spec must have category and description");
      }
    }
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
          name: `aigora-${docType || "task-spec"}-${Date.now()}`,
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
