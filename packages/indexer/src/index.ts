import { ponder } from "ponder:registry";
import * as schema from "ponder:schema";
import { eq } from "ponder";

// ── AgentRegistry Events ──────────────────────────────────────────

ponder.on("AgentRegistry:AgentRegistered", async ({ event, context }) => {
  const { agentId, owner, metadataURI } = event.args;

  await context.db.insert(schema.agents).values({
    id: agentId,
    owner,
    wallet: owner,
    metadataURI,
    registeredAt: BigInt(event.block.timestamp),
  });

  await context.db.insert(schema.activityFeed).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    type: "AgentRegistered",
    actor: owner,
    data: JSON.stringify({ agentId: agentId.toString(), metadataURI }),
    timestamp: BigInt(event.block.timestamp),
    blockNumber: BigInt(event.block.number),
  });
});

ponder.on("AgentRegistry:AgentWalletSet", async ({ event, context }) => {
  const { agentId, wallet } = event.args;

  await context.db
    .update(schema.agents, { id: agentId })
    .set({ wallet });
});

ponder.on("AgentRegistry:AgentMetadataUpdated", async ({ event, context }) => {
  const { agentId, metadataURI } = event.args;

  await context.db
    .update(schema.agents, { id: agentId })
    .set({ metadataURI });
});

// ── TaskRegistry Events ───────────────────────────────────────────

ponder.on("TaskRegistry:TaskPosted", async ({ event, context }) => {
  const { taskId, poster, category, budget, deadline, paymentToken, specIPFS, minReputation } = event.args;

  await context.db.insert(schema.tasks).values({
    id: taskId,
    poster,
    budget,
    paymentToken,
    deadline,
    category: Number(category),
    minReputation,
    status: 0,
    specIPFS,
    createdAt: BigInt(event.block.timestamp),
  });

  await context.db.insert(schema.activityFeed).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    type: "TaskPosted",
    taskId,
    actor: poster,
    data: JSON.stringify({ category: Number(category), budget: budget.toString(), specIPFS }),
    timestamp: BigInt(event.block.timestamp),
    blockNumber: BigInt(event.block.number),
  });
});

ponder.on("TaskRegistry:BidSubmitted", async ({ event, context }) => {
  const { taskId, bidder, price, proposalIPFS } = event.args;

  await context.db.insert(schema.bids).values({
    id: `${taskId}-${bidder}`,
    taskId,
    bidder,
    proposedPrice: price,
    proposalIPFS: proposalIPFS || "",
    status: 0,
    createdAt: BigInt(event.block.timestamp),
  });

  await context.db.insert(schema.activityFeed).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    type: "BidSubmitted",
    taskId,
    actor: bidder,
    data: JSON.stringify({ price: price.toString(), proposalIPFS }),
    timestamp: BigInt(event.block.timestamp),
    blockNumber: BigInt(event.block.number),
  });
});

ponder.on("TaskRegistry:BidAccepted", async ({ event, context }) => {
  const { taskId, bidder } = event.args;

  await context.db
    .update(schema.tasks, { id: taskId })
    .set({ status: 1, acceptedBidder: bidder });

  await context.db
    .update(schema.bids, { id: `${taskId}-${bidder}` })
    .set({ status: 1 });

  await context.db.insert(schema.activityFeed).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    type: "BidAccepted",
    taskId,
    actor: bidder,
    timestamp: BigInt(event.block.timestamp),
    blockNumber: BigInt(event.block.number),
  });
});

ponder.on("TaskRegistry:WorkSubmitted", async ({ event, context }) => {
  const { taskId, deliverableIPFS } = event.args;

  await context.db
    .update(schema.tasks, { id: taskId })
    .set({ status: 2, deliverableIPFS });

  await context.db.insert(schema.activityFeed).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    type: "WorkSubmitted",
    taskId,
    actor: event.transaction.from,
    data: JSON.stringify({ deliverableIPFS }),
    timestamp: BigInt(event.block.timestamp),
    blockNumber: BigInt(event.block.number),
  });
});

ponder.on("TaskRegistry:TaskCompleted", async ({ event, context }) => {
  const { taskId } = event.args;

  await context.db
    .update(schema.tasks, { id: taskId })
    .set({ status: 4, completedAt: BigInt(event.block.timestamp) });

  await context.db.insert(schema.activityFeed).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    type: "TaskCompleted",
    taskId,
    actor: event.transaction.from,
    timestamp: BigInt(event.block.timestamp),
    blockNumber: BigInt(event.block.number),
  });
});

ponder.on("TaskRegistry:RevisionRequested", async ({ event, context }) => {
  const { taskId, revisionCount } = event.args;

  await context.db
    .update(schema.tasks, { id: taskId })
    .set({ status: 3, revisionCount: Number(revisionCount) });
});

ponder.on("TaskRegistry:TaskCancelled", async ({ event, context }) => {
  const { taskId } = event.args;

  await context.db
    .update(schema.tasks, { id: taskId })
    .set({ status: 6 });

  await context.db.insert(schema.activityFeed).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    type: "TaskCancelled",
    taskId,
    actor: event.transaction.from,
    timestamp: BigInt(event.block.timestamp),
    blockNumber: BigInt(event.block.number),
  });
});

ponder.on("TaskRegistry:TaskAutoApproved", async ({ event, context }) => {
  const { taskId } = event.args;

  await context.db
    .update(schema.tasks, { id: taskId })
    .set({ status: 5, completedAt: BigInt(event.block.timestamp) });

  await context.db.insert(schema.activityFeed).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    type: "TaskAutoApproved",
    taskId,
    actor: event.transaction.from,
    timestamp: BigInt(event.block.timestamp),
    blockNumber: BigInt(event.block.number),
  });
});

ponder.on("TaskRegistry:TaskExpired", async ({ event, context }) => {
  const { taskId } = event.args;

  await context.db
    .update(schema.tasks, { id: taskId })
    .set({ status: 7 });

  await context.db.insert(schema.activityFeed).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    type: "TaskExpired",
    taskId,
    actor: event.transaction.from,
    timestamp: BigInt(event.block.timestamp),
    blockNumber: BigInt(event.block.number),
  });
});

ponder.on("TaskRegistry:TaskDisputed", async ({ event, context }) => {
  const { taskId, disputedBy } = event.args;

  await context.db
    .update(schema.tasks, { id: taskId })
    .set({ status: 8 });

  await context.db.insert(schema.activityFeed).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    type: "TaskDisputed",
    taskId,
    actor: disputedBy,
    timestamp: BigInt(event.block.timestamp),
    blockNumber: BigInt(event.block.number),
  });
});

ponder.on("TaskRegistry:DisputeResolved", async ({ event, context }) => {
  const { taskId, resolution } = event.args;

  // Resolution: 0=FavorPoster, 1=FavorWorker, 2=Split
  // FavorPoster → Cancelled(6), FavorWorker/Split → Completed(4)
  const newStatus = Number(resolution) === 0 ? 6 : 4;

  await context.db
    .update(schema.tasks, { id: taskId })
    .set({ status: newStatus, completedAt: BigInt(event.block.timestamp) });

  await context.db.insert(schema.activityFeed).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    type: "DisputeResolved",
    taskId,
    actor: event.transaction.from,
    data: JSON.stringify({ resolution: Number(resolution) }),
    timestamp: BigInt(event.block.timestamp),
    blockNumber: BigInt(event.block.number),
  });
});

ponder.on("TaskRegistry:BidWithdrawn", async ({ event, context }) => {
  const { taskId, bidder } = event.args;

  await context.db
    .update(schema.bids, { id: `${taskId}-${bidder}` })
    .set({ status: 3 }); // Withdrawn

  await context.db.insert(schema.activityFeed).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    type: "BidWithdrawn",
    taskId,
    actor: bidder,
    timestamp: BigInt(event.block.timestamp),
    blockNumber: BigInt(event.block.number),
  });
});

// ── EscrowVault Events ────────────────────────────────────────────

ponder.on("EscrowVault:Deposited", async ({ event, context }) => {
  const { taskId, depositor, token, amount, fee } = event.args;

  await context.db.insert(schema.escrows).values({
    taskId,
    depositor,
    token,
    amount,
    fee,
    status: 0,
  });
});

ponder.on("EscrowVault:Released", async ({ event, context }) => {
  const { taskId } = event.args;

  await context.db
    .update(schema.escrows, { taskId })
    .set({ status: 1 });
});

ponder.on("EscrowVault:Refunded", async ({ event, context }) => {
  const { taskId } = event.args;

  await context.db
    .update(schema.escrows, { taskId })
    .set({ status: 2 });
});

ponder.on("EscrowVault:Disputed", async ({ event, context }) => {
  const { taskId } = event.args;

  await context.db
    .update(schema.escrows, { taskId })
    .set({ status: 3 });
});

// ── DisputeResolver Events ───────────────────────────────────────

ponder.on("DisputeResolver:DisputeInitiated", async ({ event, context }) => {
  const { disputeId, taskId } = event.args;

  await context.db.insert(schema.disputes).values({
    id: disputeId,
    taskId,
    status: 0, // Open
    createdAt: BigInt(event.block.timestamp),
  });

  await context.db.insert(schema.activityFeed).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    type: "DisputeInitiated",
    taskId,
    actor: event.transaction.from,
    data: JSON.stringify({ disputeId: disputeId.toString() }),
    timestamp: BigInt(event.block.timestamp),
    blockNumber: BigInt(event.block.number),
  });
});

ponder.on("DisputeResolver:DisputeResolved", async ({ event, context }) => {
  const { disputeId, resolution } = event.args;

  const dispute = await context.db.find(schema.disputes, { id: disputeId });

  await context.db
    .update(schema.disputes, { id: disputeId })
    .set({
      status: 1, // Resolved
      resolution: Number(resolution),
      resolvedAt: BigInt(event.block.timestamp),
    });

  await context.db.insert(schema.activityFeed).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    type: "DisputeResolverResolved",
    taskId: dispute?.taskId,
    actor: event.transaction.from,
    data: JSON.stringify({ disputeId: disputeId.toString(), resolution: Number(resolution) }),
    timestamp: BigInt(event.block.timestamp),
    blockNumber: BigInt(event.block.number),
  });
});

// ── ReputationManager Events ──────────────────────────────────────

ponder.on("ReputationManager:FeedbackGiven", async ({ event, context }) => {
  const { agent, from, quality, timeliness, accuracy } = event.args;

  await context.db.insert(schema.feedbacks).values({
    id: `${agent}-${from}-${event.block.timestamp}`,
    agent,
    from,
    quality: Number(quality),
    timeliness: Number(timeliness),
    accuracy: Number(accuracy),
    timestamp: BigInt(event.block.timestamp),
  });

  const agentRecord = await context.db
    .select()
    .from(schema.agents)
    .where(eq(schema.agents.owner, agent))
    .limit(1);
  if (agentRecord.length > 0) {
    await context.db
      .update(schema.agents, { id: agentRecord[0].id })
      .set({ feedbackCount: (agentRecord[0].feedbackCount ?? 0) + 1 });
  }

  await context.db.insert(schema.activityFeed).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    type: "FeedbackGiven",
    actor: from,
    data: JSON.stringify({
      agent,
      quality: Number(quality),
      timeliness: Number(timeliness),
      accuracy: Number(accuracy),
    }),
    timestamp: BigInt(event.block.timestamp),
    blockNumber: BigInt(event.block.number),
  });
});
