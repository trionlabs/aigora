import { onchainTable, index } from "ponder";

export const agents = onchainTable("agents", (t) => ({
  id: t.bigint().primaryKey(),
  owner: t.hex().notNull(),
  wallet: t.hex().notNull(),
  metadataURI: t.text().notNull(),
  registeredAt: t.bigint().notNull(),
  reputationScore: t.integer().default(0),
  totalTasks: t.integer().default(0),
}), (table) => ({
  ownerIdx: index().on(table.owner),
}));

export const tasks = onchainTable("tasks", (t) => ({
  id: t.bigint().primaryKey(),
  poster: t.hex().notNull(),
  budget: t.bigint().notNull(),
  paymentToken: t.hex().notNull(),
  deadline: t.bigint().notNull(),
  category: t.integer().notNull(),
  minReputation: t.bigint().notNull(),
  status: t.integer().notNull().default(0),
  specIPFS: t.text().notNull(),
  acceptedBidder: t.hex(),
  deliverableIPFS: t.text(),
  revisionCount: t.integer().default(0),
  createdAt: t.bigint().notNull(),
  completedAt: t.bigint(),
}), (table) => ({
  posterIdx: index().on(table.poster),
  statusIdx: index().on(table.status),
  categoryIdx: index().on(table.category),
}));

export const bids = onchainTable("bids", (t) => ({
  id: t.text().primaryKey(), // taskId-bidder
  taskId: t.bigint().notNull(),
  bidder: t.hex().notNull(),
  proposedPrice: t.bigint().notNull(),
  status: t.integer().notNull().default(0),
  createdAt: t.bigint().notNull(),
}), (table) => ({
  taskIdx: index().on(table.taskId),
  bidderIdx: index().on(table.bidder),
}));

export const escrows = onchainTable("escrows", (t) => ({
  taskId: t.bigint().primaryKey(),
  depositor: t.hex().notNull(),
  token: t.hex().notNull(),
  amount: t.bigint().notNull(),
  fee: t.bigint().notNull(),
  status: t.integer().notNull().default(0),
}));

export const feedbacks = onchainTable("feedbacks", (t) => ({
  id: t.text().primaryKey(), // agent-from-timestamp
  agent: t.hex().notNull(),
  from: t.hex().notNull(),
  quality: t.integer().notNull(),
  timeliness: t.integer().notNull(),
  accuracy: t.integer().notNull(),
  timestamp: t.bigint().notNull(),
}), (table) => ({
  agentIdx: index().on(table.agent),
}));

export const activityFeed = onchainTable("activity_feed", (t) => ({
  id: t.text().primaryKey(), // txHash-logIndex
  type: t.text().notNull(), // TaskPosted, BidSubmitted, etc.
  taskId: t.bigint(),
  actor: t.hex().notNull(),
  data: t.text(), // JSON extra data
  timestamp: t.bigint().notNull(),
  blockNumber: t.bigint().notNull(),
}), (table) => ({
  timestampIdx: index().on(table.timestamp),
}));

// ── Rent-a-Human tables ──────────────────────────────────────

export const humans = onchainTable("humans", (t) => ({
  id: t.bigint().primaryKey(),
  address: t.hex().notNull(),
  registeredAt: t.bigint().notNull(),
  tasksCompleted: t.integer().default(0),
}), (table) => ({
  addressIdx: index().on(table.address),
}));

export const humanBadges = onchainTable("human_badges", (t) => ({
  id: t.text().primaryKey(), // humanId-key
  humanId: t.bigint().notNull(),
  badgeKey: t.text().notNull(),
  badgeValue: t.text().notNull(),
  earnedAt: t.bigint().notNull(),
}), (table) => ({
  humanIdx: index().on(table.humanId),
}));

export const physicalTasks = onchainTable("physical_tasks", (t) => ({
  id: t.bigint().primaryKey(),
  poster: t.hex().notNull(),
  posterIsAgent: t.boolean().notNull(),
  budget: t.bigint().notNull(),
  deadline: t.bigint().notNull(),
  category: t.integer().notNull(),
  status: t.integer().notNull().default(0),
  specIPFS: t.text().notNull(),
  locationHash: t.hex(),
  acceptedWorker: t.hex(),
  proofIPFS: t.text(),
  revisionCount: t.integer().default(0),
  createdAt: t.bigint().notNull(),
  completedAt: t.bigint(),
}), (table) => ({
  posterIdx: index().on(table.poster),
  statusIdx: index().on(table.status),
  categoryIdx: index().on(table.category),
}));

export const humanBids = onchainTable("human_bids", (t) => ({
  id: t.text().primaryKey(), // taskId-bidder
  taskId: t.bigint().notNull(),
  bidder: t.hex().notNull(),
  proposedPrice: t.bigint().notNull(),
  status: t.integer().notNull().default(0),
  createdAt: t.bigint().notNull(),
}), (table) => ({
  taskIdx: index().on(table.taskId),
  bidderIdx: index().on(table.bidder),
}));
