import { ponder } from "ponder:registry";
import * as schema from "ponder:schema";
import { desc, eq, and, gte, lte } from "ponder";

ponder.get("/tasks", async (c) => {
  const category = c.req.query("category");
  const status = c.req.query("status");
  const limit = parseInt(c.req.query("limit") ?? "50");

  let query = c.db.select().from(schema.tasks);

  // Apply filters
  const conditions = [];
  if (category !== undefined) {
    conditions.push(eq(schema.tasks.category, parseInt(category)));
  }
  if (status !== undefined) {
    conditions.push(eq(schema.tasks.status, parseInt(status)));
  }

  if (conditions.length > 0) {
    query = query.where(and(...conditions)) as any;
  }

  const results = await query
    .orderBy(desc(schema.tasks.createdAt))
    .limit(limit);

  return c.json(results);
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
    .orderBy(desc(schema.feedbacks.timestamp));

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
