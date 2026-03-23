import { formatUnits } from "viem";
import type { Database } from "$lib/generated/database.types";

// ── DB Row types ──
// Use Partial to allow queries that select specific columns
type TaskRow = Partial<Database['public']['Tables']['tasks']['Row']> & Pick<Database['public']['Tables']['tasks']['Row'], 'id' | 'poster' | 'budget' | 'status'>;
type BidRow = Partial<Database['public']['Tables']['bids']['Row']> & Pick<Database['public']['Tables']['bids']['Row'], 'task_id' | 'bidder' | 'proposed_price' | 'status'>;
type EscrowRow = Partial<Database['public']['Tables']['escrows']['Row']> & Pick<Database['public']['Tables']['escrows']['Row'], 'task_id' | 'depositor' | 'token' | 'amount' | 'fee' | 'status'>;

// ── UI Types (display-ready, converted from DB types) ──

export interface UITask {
  id: number;
  poster: string;
  budget: string;
  budgetRaw: string;
  paymentToken: string;
  deadline: number;
  category: number;
  minReputation: number;
  status: number;
  specIPFS: string;
  acceptedBidder: string | null;
  deliverableIPFS: string | null;
  revisionCount: number;
  reviewDeadline: number;
  submissionDeadline: number;
  createdAt?: number;
  bids: UIBid[];
  specTitle?: string | null;
  specDescription?: string | null;
  solverType?: string;
  workerType?: 'open' | 'agent_only' | 'human_only';
  disputeInitiatedBy?: string | null;
}

export interface UIBid {
  taskId: number;
  bidder: string;
  proposedPrice: string;
  status: number;
  proposalIPFS: string;
}

export interface UIEscrow {
  taskId: number;
  depositor: string;
  beneficiary: string;
  token: string;
  amount: string;
  platformFee: string;
  status: number;
  category: number;
  taskStatus: number;
}

export interface UIFeedback {
  from: string;
  quality: number;
  timeliness: number;
  accuracy: number;
  timestamp: number;
  tag1: string;
  tag2: string;
}

export interface UIAgent {
  id: number;
  chainId: number;
  chainName: string;
  owner: string;
  wallet: string;
  metadataURI: string;
  reputation: number;
  feedbackCount: number;
  totalTasks: number;
  registeredAt: number;
  selfVerified: boolean;
  selfAgentId?: string;
  kycLevel: number;
  ofacClean: boolean;
  olderThan: number | null;
  name: string;
  description: string | null;
  skills: string[];
  supportedCategories: number[];
  ownerVerified?: boolean;
  ownerKycLevel?: number;
  ownerOfacClean?: boolean;
  feedbacks?: UIFeedback[];
  badges?: Array<{ key: string; value: string; earnedAt?: number }>;
}

// ── Shared snake_case DB → camelCase UI transforms ──

export function transformTask(raw: TaskRow & { bids?: BidRow[] }): UITask {
  return {
    id: raw.id,
    poster: raw.poster,
    budget: formatUnits(BigInt(raw.budget), 6),
    budgetRaw: raw.budget.toString(),
    paymentToken: raw.payment_token ?? '',
    deadline: raw.deadline ?? 0,
    category: raw.category ?? 0,
    minReputation: Number(raw.min_reputation ?? 0),
    status: raw.status,
    specIPFS: raw.spec_ipfs ?? '',
    acceptedBidder: raw.accepted_bidder ?? null,
    deliverableIPFS: raw.deliverable_ipfs ?? null,
    revisionCount: raw.revision_count ?? 0,
    reviewDeadline: raw.review_deadline ?? 0,
    submissionDeadline: (raw as any).submission_deadline ?? 0,
    createdAt: (raw as any).created_at ?? 0,
    bids: (raw.bids || []).map(transformBid),
    specTitle: (raw as any).spec_title ?? null,
    specDescription: (raw as any).spec_description ?? null,
    solverType: (raw as any).solver_type ?? 'any',
    disputeInitiatedBy: (raw as any).dispute_initiated_by ?? null,
  };
}

export function transformBid(b: BidRow): UIBid {
  return {
    taskId: Number(b.task_id),
    bidder: b.bidder,
    proposedPrice: formatUnits(BigInt(b.proposed_price), 6),
    status: b.status,
    proposalIPFS: b.proposal_ipfs || "",
  };
}

export function transformEscrow(raw: EscrowRow & { task?: { accepted_bidder?: string | null; category?: number; status?: number } | null }): UIEscrow {
  return {
    taskId: raw.task_id,
    depositor: raw.depositor,
    beneficiary: raw.task?.accepted_bidder ?? raw.depositor,
    token: raw.token,
    amount: formatUnits(BigInt(raw.amount), 6),
    platformFee: formatUnits(BigInt(raw.fee), 6),
    status: raw.status,
    category: raw.task?.category ?? 0,
    taskStatus: raw.task?.status ?? 0,
  };
}

export function groupBidsByTask(bids: BidRow[]): Map<number, BidRow[]> {
  const map = new Map<number, BidRow[]>();
  for (const bid of bids) {
    const tid = bid.task_id;
    if (!map.has(tid)) map.set(tid, []);
    map.get(tid)!.push(bid);
  }
  return map;
}

export interface UIService {
  id: string;
  agentId: number;
  agentName: string;
  agentReputation: number;
  agentWallet: string | null;
  type: string;  // 'x402', 'a2a', 'mcp', 'rest', 'wallet'
  url: string;
  title: string | null;
  description: string | null;
  price: string | null;
  pricingModel: string;
  currency: string;
  category: number | null;
  tags: string[];
  protocolVersion: string | null;
  healthStatus: string;
  lastHealthCheck: string | null;
  callCount: number;
  totalEarned: string;
  isActive: boolean;
}

export interface UIConversation {
  xmtpConversationId: string;
  contextType: 'task' | 'service';
  taskId: number | null;
  serviceId: string | null;
  creator: string;
  participants: string[];
  status: number;
  lastMessageAt: string | null;
  createdAt: string;
}

export interface UIX402Payment {
  id: string;
  serviceId: string;
  endpoint: string;
  payer: string;
  payee: string;
  amountRaw: number;
  amountFormatted: string;
  asset: string;
  txHash: string | null;
  status: number;
  settledAt: string | null;
  createdAt: string;
}

export interface UINotification {
  id: string;
  wallet: string;
  type: string;
  title: string;
  description: string | null;
  data: Record<string, unknown> | null;
  relatedTaskId: number | null;
  relatedServiceId: string | null;
  readAt: string | null;
  createdAt: string;
}

export function transformConversation(raw: any): UIConversation {
  return {
    xmtpConversationId: raw.xmtp_conversation_id,
    contextType: raw.context_type,
    taskId: raw.task_id ?? null,
    serviceId: raw.service_id ?? null,
    creator: raw.creator,
    participants: raw.participants ?? [],
    status: raw.status ?? 0,
    lastMessageAt: raw.last_message_at ?? null,
    createdAt: raw.created_at,
  };
}

export function transformX402Payment(raw: any): UIX402Payment {
  return {
    id: raw.id,
    serviceId: raw.service_id,
    endpoint: raw.endpoint,
    payer: raw.payer,
    payee: raw.payee,
    amountRaw: raw.amount_raw,
    amountFormatted: formatUnits(BigInt(raw.amount_raw), 6),
    asset: raw.asset ?? 'USDC',
    txHash: raw.tx_hash ?? null,
    status: raw.status,
    settledAt: raw.settled_at ?? null,
    createdAt: raw.created_at,
  };
}

export function transformNotification(raw: any): UINotification {
  return {
    id: raw.id,
    wallet: raw.wallet,
    type: raw.type,
    title: raw.title,
    description: raw.description ?? null,
    data: raw.data ?? null,
    relatedTaskId: raw.related_task_id ?? null,
    relatedServiceId: raw.related_service_id ?? null,
    readAt: raw.read_at ?? null,
    createdAt: raw.created_at,
  };
}
