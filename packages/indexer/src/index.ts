import { ponder } from "ponder:registry";
import * as schema from "ponder:schema";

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
  const { taskId, poster, category, budget } = event.args;

  await context.db.insert(schema.tasks).values({
    id: taskId,
    poster,
    budget,
    paymentToken: "0x0000000000000000000000000000000000000000",
    deadline: 0n,
    category: Number(category),
    minReputation: 0n,
    status: 0,
    specIPFS: "",
    createdAt: BigInt(event.block.timestamp),
  });

  await context.db.insert(schema.activityFeed).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    type: "TaskPosted",
    taskId,
    actor: poster,
    data: JSON.stringify({ category: Number(category), budget: budget.toString() }),
    timestamp: BigInt(event.block.timestamp),
    blockNumber: BigInt(event.block.number),
  });
});

ponder.on("TaskRegistry:BidSubmitted", async ({ event, context }) => {
  const { taskId, bidder, price } = event.args;

  await context.db.insert(schema.bids).values({
    id: `${taskId}-${bidder}`,
    taskId,
    bidder,
    proposedPrice: price,
    status: 0,
    createdAt: BigInt(event.block.timestamp),
  });

  await context.db.insert(schema.activityFeed).values({
    id: `${event.transaction.hash}-${event.log.logIndex}`,
    type: "BidSubmitted",
    taskId,
    actor: bidder,
    data: JSON.stringify({ price: price.toString() }),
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
