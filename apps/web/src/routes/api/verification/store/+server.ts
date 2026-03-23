import { json, error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { isRateLimited } from "$lib/server/rate-limit";
import { guardSession } from "$lib/server/auth";
import { supabaseAdmin } from "$lib/server/supabase.server";

export const POST: RequestHandler = async ({ request, cookies, getClientAddress }) => {
  const auth = guardSession(cookies);
  if (auth instanceof Response) return auth;

  if (isRateLimited(getClientAddress(), 10)) {
    throw error(429, "Rate limit exceeded");
  }

  const body = await request.json();

  // Validate required fields
  if (!body.taskId || typeof body.taskId !== "number") {
    throw error(400, "taskId must be a number");
  }
  if (!body.review || typeof body.review !== "object") {
    throw error(400, "review must be a ChecklistReview object");
  }
  if (!Array.isArray(body.review.items) || body.review.items.length === 0) {
    throw error(400, "review.items must be a non-empty array");
  }
  if (!["approve", "revision", "dispute"].includes(body.review.decision)) {
    throw error(400, "review.decision must be approve, revision, or dispute");
  }
  if (typeof body.review.weightedScore !== "number") {
    throw error(400, "review.weightedScore must be a number");
  }

  if (!supabaseAdmin) {
    // Dev fallback — return mock ID
    return json({ id: crypto.randomUUID() });
  }

  const sb = supabaseAdmin as any;

  // Authorization: only task poster can submit reviews
  const { data: task } = await sb
    .from("tasks")
    .select("poster, accepted_bidder, status")
    .eq("id", body.taskId)
    .maybeSingle();

  if (!task) throw error(404, "Task not found");
  if (task.poster !== auth.address.toLowerCase()) {
    throw error(403, "Only the task poster can submit reviews");
  }

  try {
    const { error: insertError } = await sb
      .from("verification_results")
      .insert({
        task_id: body.taskId,
        reviewer: auth.address.toLowerCase(),
        revision_number: body.review.revisionNumber ?? 0,
        source: "poster",
        decision: body.review.decision,
        weighted_score: body.review.weightedScore,
        items: body.review.items,
        review_cid: body.reviewCid || null,
      });
    if (insertError) {
      console.error("[verification/store] Insert error:", insertError);
    }
  } catch (e) {
    console.error("[verification/store] Insert failed:", e);
  }

  return json({ id: crypto.randomUUID() });
};
