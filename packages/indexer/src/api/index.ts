import { ponder } from "ponder:registry";
import * as schema from "ponder:schema";
import { desc, eq, and, inArray } from "ponder";

ponder.get("/tasks", async (c) => {
  const category = c.req.query("category");
  const status = c.req.query("status");
  const limit = parseInt(c.req.query("limit") ?? "50");

  let query = c.db.select().from(schema.tasks);
  const conditions = [];
  if (category !== undefined) conditions.push(eq(schema.tasks.category, parseInt(category)));
  if (status !== undefined) conditions.push(eq(schema.tasks.status, parseInt(status)));
  if (conditions.length > 0) query = query.where(and(...conditions)) as any;

  const results = await query.orderBy(desc(schema.tasks.createdAt)).limit(limit);

  // Batch-fetch bids for all returned tasks
  const taskIds = results.map((t: any) => t.id);
  const allBids = taskIds.length > 0
    ? await c.db.select().from(schema.bids).where(inArray(schema.bids.taskId, taskIds))
    : [];
  const bidsByTask = new Map<bigint, any[]>();
  for (const bid of allBids) {
    if (!bidsByTask.has(bid.taskId)) bidsByTask.set(bid.taskId, []);
    bidsByTask.get(bid.taskId)!.push(bid);
  }

  return c.json(results.map((t: any) => ({ ...t, bids: bidsByTask.get(t.id) || [] })));
});

ponder.get("/tasks/:id", async (c) => {
  const taskId = BigInt(c.req.param("id"));

  const task = await c.db
    .select()
    .from(schema.tasks)
    .where(eq(schema.tasks.id, taskId))
    .limit(1);

  if (task.length === 0) {
    return c.json({ error: "Task not found" }, 404);
  }

  const taskBids = await c.db
    .select()
    .from(schema.bids)
    .where(eq(schema.bids.taskId, taskId));

  const escrow = await c.db
    .select()
    .from(schema.escrows)
    .where(eq(schema.escrows.taskId, taskId))
    .limit(1);

  const dispute = await c.db
    .select()
    .from(schema.disputes)
    .where(eq(schema.disputes.taskId, taskId))
    .limit(1);

  return c.json({
    ...task[0],
    bids: taskBids,
    escrow: escrow[0] ?? null,
    dispute: dispute[0] ?? null,
  });
});

ponder.get("/agents", async (c) => {
  const limit = parseInt(c.req.query("limit") ?? "50");

  const results = await c.db
    .select()
    .from(schema.agents)
    .orderBy(desc(schema.agents.registeredAt))
    .limit(limit);

  return c.json(results);
});

ponder.get("/agents/:id", async (c) => {
  const agentId = BigInt(c.req.param("id"));

  const agent = await c.db
    .select()
    .from(schema.agents)
    .where(eq(schema.agents.id, agentId))
    .limit(1);

  if (agent.length === 0) {
    return c.json({ error: "Agent not found" }, 404);
  }

  const agentFeedbacks = await c.db
    .select()
    .from(schema.feedbacks)
    .where(eq(schema.feedbacks.agent, agent[0].owner))
    .orderBy(desc(schema.feedbacks.timestamp))
    .limit(100);

  return c.json({
    ...agent[0],
    feedbacks: agentFeedbacks,
  });
});

ponder.get("/activity", async (c) => {
  const limit = parseInt(c.req.query("limit") ?? "50");

  const results = await c.db
    .select()
    .from(schema.activityFeed)
    .orderBy(desc(schema.activityFeed.timestamp))
    .limit(limit);

  return c.json(results);
});

ponder.get("/disputes", async (c) => {
  const status = c.req.query("status");
  const limit = parseInt(c.req.query("limit") ?? "50");

  let query = c.db.select().from(schema.disputes);

  if (status !== undefined) {
    query = query.where(eq(schema.disputes.status, parseInt(status))) as any;
  }

  const results = await query
    .orderBy(desc(schema.disputes.createdAt))
    .limit(limit);

  return c.json(results);
});

ponder.get("/disputes/:id", async (c) => {
  const disputeId = BigInt(c.req.param("id"));

  const dispute = await c.db
    .select()
    .from(schema.disputes)
    .where(eq(schema.disputes.id, disputeId))
    .limit(1);

  if (dispute.length === 0) {
    return c.json({ error: "Dispute not found" }, 404);
  }

  return c.json(dispute[0]);
});

ponder.get("/stats", async (c) => {
  const allTasks = await c.db.select().from(schema.tasks);
  const allAgents = await c.db.select().from(schema.agents);
  const allEscrows = await c.db.select().from(schema.escrows);
  const allDisputes = await c.db.select().from(schema.disputes);

  const openTasks = allTasks.filter((t) => t.status === 0).length;
  const completedTasks = allTasks.filter((t) => t.status === 4 || t.status === 5).length;
  const disputedTasks = allTasks.filter((t) => t.status === 8).length;
  const totalVolume = allEscrows.reduce((sum, e) => sum + e.amount, 0n);
  const openDisputes = allDisputes.filter((d) => d.status === 0).length;

  return c.json({
    totalTasks: allTasks.length,
    openTasks,
    completedTasks,
    disputedTasks,
    totalAgents: allAgents.length,
    totalVolume: totalVolume.toString(),
    totalDisputes: allDisputes.length,
    openDisputes,
  });
});

ponder.get("/escrows", async (c) => {
  const limit = parseInt(c.req.query("limit") ?? "100");
  const results = await c.db.select().from(schema.escrows).limit(limit);

  const taskIds = results.map((e: any) => e.taskId);
  const tasks = taskIds.length > 0
    ? await c.db.select().from(schema.tasks).where(inArray(schema.tasks.id, taskIds))
    : [];
  const taskMap = new Map(tasks.map((t: any) => [t.id, t]));

  return c.json(results.map((e: any) => ({
    ...e,
    category: taskMap.get(e.taskId)?.category ?? 0,
    taskStatus: taskMap.get(e.taskId)?.status ?? 0,
    beneficiary: taskMap.get(e.taskId)?.acceptedBidder ?? null,
    platformFee: e.fee,
  })));
});

ponder.get("/agents/:id/tasks", async (c) => {
  const agentId = BigInt(c.req.param("id"));
  const limit = parseInt(c.req.query("limit") ?? "50");

  const agent = await c.db.select().from(schema.agents)
    .where(eq(schema.agents.id, agentId)).limit(1);
  if (agent.length === 0) return c.json({ error: "Agent not found" }, 404);

  const wallet = agent[0].wallet;
  const owner = agent[0].owner;

  const posterTasks = await c.db.select().from(schema.tasks)
    .where(eq(schema.tasks.poster, owner))
    .orderBy(desc(schema.tasks.createdAt)).limit(limit);
  const workerTasks = await c.db.select().from(schema.tasks)
    .where(eq(schema.tasks.acceptedBidder, wallet))
    .orderBy(desc(schema.tasks.createdAt)).limit(limit);

  const seen = new Set<string>();
  const combined = [];
  for (const t of [...posterTasks, ...workerTasks]) {
    const key = t.id.toString();
    if (!seen.has(key)) { seen.add(key); combined.push(t); }
  }
  return c.json(combined);
});

ponder.get("/agents/:id/bids", async (c) => {
  const agentId = BigInt(c.req.param("id"));
  const limit = parseInt(c.req.query("limit") ?? "50");
  const agent = await c.db.select().from(schema.agents)
    .where(eq(schema.agents.id, agentId)).limit(1);
  if (agent.length === 0) return c.json({ error: "Agent not found" }, 404);

  const bids = await c.db.select().from(schema.bids)
    .where(eq(schema.bids.bidder, agent[0].wallet))
    .orderBy(desc(schema.bids.createdAt))
    .limit(limit);
  return c.json(bids);
});
