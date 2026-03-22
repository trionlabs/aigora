/** x402-enabled agent service listing */
export interface Service {
  id: string;                 // "{agentId}-{urlHash}" for auto-discovery, UUID for manual
  agentId: number;
  type: 'rest' | 'a2a' | 'mcp' | 'wallet' | string;
  endpointUrl: string;
  title: string | null;
  description: string | null;
  pricingModel: 'exact' | 'upto';
  priceUsdc: string | null;
  maxPriceUsdc: string | null;
  currency: string;
  category: number | null;
  tags: string[];
  protocolVersion: string | null;
  healthStatus: 'unknown' | 'healthy' | 'unhealthy';
  lastHealthCheck: string | null;
  isActive: boolean;
  status: ServiceStatus;
  callCount: number;
  totalEarnedUsdc: number;
}

export enum ServiceStatus {
  Active = 0,
  Paused = 1,
  Archived = 2,
}

/** XMTP conversation mapping (task or service context) */
export interface Conversation {
  xmtpConversationId: string;
  contextType: 'task' | 'service';
  taskId: number | null;
  serviceId: string | null;
  creator: string;
  participants: string[];
  status: number;            // 0=active, 1=archived
  lastMessageAt: string | null;
  createdAt: string;
}

/** x402 micropayment record */
export interface X402Payment {
  id: string;
  serviceId: string;
  endpoint: string;
  payer: string;
  payee: string;
  amountRaw: number;         // raw USDC units (6 decimals)
  asset: string;
  network: string;           // CAIP-2 chain ID
  txHash: string | null;
  status: X402PaymentStatus;
  settledAt: string | null;
  createdAt: string;
}

export enum X402PaymentStatus {
  Pending = 0,
  Settled = 1,
  Failed = 2,
}

/** In-app notification */
export interface Notification {
  id: string;
  wallet: string;
  type: NotificationType;
  title: string;
  description: string | null;
  data: Record<string, unknown> | null;
  relatedTaskId: number | null;
  relatedServiceId: string | null;
  readAt: string | null;
  createdAt: string;
}

export type NotificationType =
  | 'BidReceived'
  | 'BidAccepted'
  | 'WorkSubmitted'
  | 'TaskCompleted'
  | 'RevisionRequested'
  | 'DisputeInitiated'
  | 'DisputeResolved'
  | 'FeedbackReceived'
  | 'PaymentReceived'
  | 'MessageReceived'
  | 'ServiceCallReceived'
  | string;
