import { createPublicClient, http, formatUnits, type Hex } from "viem";

const CELO_SEPOLIA_RPC = "https://forno.celo-sepolia.celo-testnet.org/";
const USDC_ADDRESS = "0x01C5C0122039549AD1493B8220cABEdD739BC44E" as Hex;

// Deployed contract addresses
const CONTRACTS = {
  aigoraHub: "0xDd81a75CCF78f7b9d4022F5053cd03BcF3D13590" as Hex,
  agentRegistry: "0xBC92b162f13064Bd2F9Ba17dBC4265150bAF3356" as Hex,
  taskRegistry: "0x424145f81391B9E379d50cf41A07a94b94EeC8Bd" as Hex,
  escrowVault: "0x38F424FEaa0DFf7fEeD255649dCb67D47856a263" as Hex,
  reputationManager: "0xEc158d00ef1d510AA922ee16ca6390dBa14E788C" as Hex,
  paymaster: "0xBabD637a37832eABb5b04b7D409d508A6D736E95" as Hex,
};

// Rent-a-Human contracts (fresh Hub deployment)
const HUMAN_CONTRACTS = {
  aigoraHub: "0xb48348A444f7a42BB2e41fE67DfC98dFf0c8D5B4" as Hex,
  escrowVault: "0x6224A8674828a30D16f21b9328dbBA0BeAAB89d2" as Hex,
  humanRegistry: "0xdD7CCb24357a0D16C1805Be97189234e3E977574" as Hex,
  humanTaskRegistry: "0x8644989Fd289d3777d717d58658ef7DA0d53faD4" as Hex,
  kycGateway: "0x6B9a6220672D35fE257EF8dAfDFcF32ef44eeE3A" as Hex,
};

export { CONTRACTS, HUMAN_CONTRACTS, USDC_ADDRESS };

const client = createPublicClient({
  chain: {
    id: 11142220,
    name: "Celo Sepolia",
    nativeCurrency: { name: "Celo", symbol: "CELO", decimals: 18 },
    rpcUrls: { default: { http: [CELO_SEPOLIA_RPC] } },
    blockExplorers: { default: { name: "Blockscout", url: "https://celo-sepolia.blockscout.com" } },
  },
  transport: http(CELO_SEPOLIA_RPC),
});

export { client };

// ── ABIs (minimal) ──────────────────────────────────────────

const AgentRegistryABI = [
  { inputs: [], name: "totalAgents", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [{ type: "address" }], name: "isRegistered", outputs: [{ type: "bool" }], stateMutability: "view", type: "function" },
  { inputs: [{ type: "address" }], name: "getAgentId", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [{ type: "uint256" }], name: "tokenURI", outputs: [{ type: "string" }], stateMutability: "view", type: "function" },
  { inputs: [{ type: "uint256" }], name: "ownerOf", outputs: [{ type: "address" }], stateMutability: "view", type: "function" },
  { inputs: [{ type: "uint256" }], name: "agentWallets", outputs: [{ type: "address" }], stateMutability: "view", type: "function" },
] as const;

const TaskRegistryABI = [
  { inputs: [], name: "totalTasks", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
  {
    inputs: [{ type: "uint256" }], name: "getTask",
    outputs: [{
      type: "tuple",
      components: [
        { name: "id", type: "uint256" }, { name: "poster", type: "address" },
        { name: "budget", type: "uint256" }, { name: "paymentToken", type: "address" },
        { name: "deadline", type: "uint256" }, { name: "category", type: "uint8" },
        { name: "minReputation", type: "uint256" }, { name: "status", type: "uint8" },
        { name: "specIPFS", type: "string" }, { name: "acceptedBidder", type: "address" },
        { name: "deliverableIPFS", type: "string" }, { name: "revisionCount", type: "uint8" },
        { name: "reviewDeadline", type: "uint256" },
      ],
    }],
    stateMutability: "view", type: "function",
  },
  {
    inputs: [{ type: "uint256" }], name: "getBids",
    outputs: [{
      type: "tuple[]",
      components: [
        { name: "taskId", type: "uint256" }, { name: "bidder", type: "address" },
        { name: "proposedPrice", type: "uint256" }, { name: "estimatedTime", type: "uint256" },
        { name: "deposit", type: "uint256" }, { name: "expiresAt", type: "uint256" },
        { name: "status", type: "uint8" },
      ],
    }],
    stateMutability: "view", type: "function",
  },
] as const;

const ReputationABI = [
  { inputs: [{ type: "address" }], name: "getReputation", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [{ type: "address" }], name: "getFeedbackCount", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
] as const;

const EscrowABI = [
  {
    inputs: [{ type: "uint256" }], name: "getEscrow",
    outputs: [{
      type: "tuple",
      components: [
        { name: "depositor", type: "address" }, { name: "beneficiary", type: "address" },
        { name: "token", type: "address" }, { name: "amount", type: "uint256" },
        { name: "platformFee", type: "uint256" }, { name: "status", type: "uint8" },
      ],
    }],
    stateMutability: "view", type: "function",
  },
] as const;

const HubABI = [
  { inputs: [], name: "platformFeeBps", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "maxRevisions", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "reviewTimeout", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
] as const;

// ── Data Fetchers ───────────────────────────────────────────

export async function getStats() {
  try {
    const [totalAgents, totalTasks, feeBps, maxRevisions, reviewTimeout] = await Promise.all([
      client.readContract({ address: CONTRACTS.agentRegistry, abi: AgentRegistryABI, functionName: "totalAgents" }),
      client.readContract({ address: CONTRACTS.taskRegistry, abi: TaskRegistryABI, functionName: "totalTasks" }),
      client.readContract({ address: CONTRACTS.aigoraHub, abi: HubABI, functionName: "platformFeeBps" }),
      client.readContract({ address: CONTRACTS.aigoraHub, abi: HubABI, functionName: "maxRevisions" }),
      client.readContract({ address: CONTRACTS.aigoraHub, abi: HubABI, functionName: "reviewTimeout" }),
    ]);
    return {
      totalAgents: Number(totalAgents),
      totalTasks: Number(totalTasks),
      platformFeeBps: Number(feeBps),
      maxRevisions: Number(maxRevisions),
      reviewTimeout: Number(reviewTimeout),
    };
  } catch (e) {
    console.error("getStats error:", e);
    return { totalAgents: 0, totalTasks: 0, platformFeeBps: 250, maxRevisions: 3, reviewTimeout: 86400 };
  }
}

export async function getAllTasks() {
  const total = await client.readContract({ address: CONTRACTS.taskRegistry, abi: TaskRegistryABI, functionName: "totalTasks" });
  const tasks = [];
  for (let i = 0n; i < total; i++) {
    const task = await client.readContract({ address: CONTRACTS.taskRegistry, abi: TaskRegistryABI, functionName: "getTask", args: [i] });
    const bids = await client.readContract({ address: CONTRACTS.taskRegistry, abi: TaskRegistryABI, functionName: "getBids", args: [i] });
    tasks.push({
      id: Number(task.id),
      poster: task.poster,
      budget: formatUnits(task.budget, 6),
      budgetRaw: task.budget.toString(),
      paymentToken: task.paymentToken,
      deadline: Number(task.deadline),
      category: Number(task.category),
      minReputation: Number(task.minReputation),
      status: Number(task.status),
      specIPFS: task.specIPFS,
      acceptedBidder: task.acceptedBidder,
      deliverableIPFS: task.deliverableIPFS,
      revisionCount: Number(task.revisionCount),
      reviewDeadline: Number(task.reviewDeadline),
      bids: bids.map((b: any) => ({
        bidder: b.bidder,
        proposedPrice: formatUnits(b.proposedPrice, 6),
        estimatedTime: Number(b.estimatedTime),
        status: Number(b.status),
      })),
    });
  }
  return tasks;
}

export async function getAllAgents() {
  const total = await client.readContract({ address: CONTRACTS.agentRegistry, abi: AgentRegistryABI, functionName: "totalAgents" });
  const agents = [];
  for (let i = 0n; i < total; i++) {
    const [owner, wallet, uri] = await Promise.all([
      client.readContract({ address: CONTRACTS.agentRegistry, abi: AgentRegistryABI, functionName: "ownerOf", args: [i] }),
      client.readContract({ address: CONTRACTS.agentRegistry, abi: AgentRegistryABI, functionName: "agentWallets", args: [i] }),
      client.readContract({ address: CONTRACTS.agentRegistry, abi: AgentRegistryABI, functionName: "tokenURI", args: [i] }),
    ]);
    const [reputation, feedbackCount] = await Promise.all([
      client.readContract({ address: CONTRACTS.reputationManager, abi: ReputationABI, functionName: "getReputation", args: [owner] }),
      client.readContract({ address: CONTRACTS.reputationManager, abi: ReputationABI, functionName: "getFeedbackCount", args: [owner] }),
    ]);
    agents.push({
      id: Number(i),
      owner,
      wallet,
      metadataURI: uri,
      reputation: Number(reputation),
      feedbackCount: Number(feedbackCount),
    });
  }
  return agents;
}

// ── Human ABIs ───────────────────────────────────────────────

const HumanRegistryABI = [
  { inputs: [], name: "totalHumans", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [{ type: "address" }], name: "humanIds", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [{ type: "uint256" }], name: "ownerOf", outputs: [{ type: "address" }], stateMutability: "view", type: "function" },
  { inputs: [{ type: "uint256" }], name: "getBadges", outputs: [{ type: "tuple[]", components: [{ name: "key", type: "string" }, { name: "value", type: "string" }, { name: "earnedAt", type: "uint256" }] }], stateMutability: "view", type: "function" },
  { inputs: [{ type: "uint256" }], name: "tasksCompleted", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
] as const;

const HumanTaskRegistryABI = [
  { inputs: [], name: "totalTasks", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
  {
    inputs: [{ type: "uint256" }], name: "getTask",
    outputs: [{
      type: "tuple",
      components: [
        { name: "id", type: "uint256" }, { name: "poster", type: "address" }, { name: "posterIsAgent", type: "bool" },
        { name: "budget", type: "uint256" }, { name: "paymentToken", type: "address" }, { name: "deadline", type: "uint256" },
        { name: "category", type: "uint8" }, { name: "status", type: "uint8" }, { name: "specIPFS", type: "string" },
        { name: "locationHash", type: "bytes32" }, { name: "acceptedWorker", type: "address" }, { name: "proofIPFS", type: "string" },
        { name: "proofHash", type: "bytes32" }, { name: "revisionCount", type: "uint8" }, { name: "reviewDeadline", type: "uint256" },
        { name: "minHumanReputation", type: "uint256" },
      ],
    }],
    stateMutability: "view", type: "function",
  },
  {
    inputs: [{ type: "uint256" }], name: "getBids",
    outputs: [{
      type: "tuple[]",
      components: [
        { name: "taskId", type: "uint256" }, { name: "bidder", type: "address" },
        { name: "proposedPrice", type: "uint256" }, { name: "estimatedTime", type: "uint256" },
        { name: "status", type: "uint8" }, { name: "proposalIPFS", type: "string" },
      ],
    }],
    stateMutability: "view", type: "function",
  },
] as const;

const CATEGORY_NAMES = ["Document Pickup", "Storefront Verification", "Package Delivery", "Meeting Attendance", "Inventory Check", "Custom"];
const STATUS_NAMES = ["Open", "In Progress", "Under Review", "Revision", "Completed", "Auto-Approved", "Cancelled", "Expired", "Disputed"];

// ── Human Data Fetchers ──────────────────────────────────────

export async function getAllHumans() {
  try {
    const total = await client.readContract({ address: HUMAN_CONTRACTS.humanRegistry, abi: HumanRegistryABI, functionName: "totalHumans" });
    const humans = [];
    for (let i = 1n; i <= total; i++) {
      const [owner, badges, completed] = await Promise.all([
        client.readContract({ address: HUMAN_CONTRACTS.humanRegistry, abi: HumanRegistryABI, functionName: "ownerOf", args: [i] }),
        client.readContract({ address: HUMAN_CONTRACTS.humanRegistry, abi: HumanRegistryABI, functionName: "getBadges", args: [i] }),
        client.readContract({ address: HUMAN_CONTRACTS.humanRegistry, abi: HumanRegistryABI, functionName: "tasksCompleted", args: [i] }),
      ]);
      humans.push({
        id: Number(i),
        owner,
        badges: (badges as any[]).map((b: any) => ({ key: b.key, value: b.value, earnedAt: Number(b.earnedAt) })),
        tasksCompleted: Number(completed),
      });
    }
    return humans;
  } catch {
    return [];
  }
}

export async function getAllPhysicalTasks() {
  try {
    const total = await client.readContract({ address: HUMAN_CONTRACTS.humanTaskRegistry, abi: HumanTaskRegistryABI, functionName: "totalTasks" });
    const tasks = [];
    for (let i = 0n; i < total; i++) {
      const task = await client.readContract({ address: HUMAN_CONTRACTS.humanTaskRegistry, abi: HumanTaskRegistryABI, functionName: "getTask", args: [i] }) as any;
      const bids = await client.readContract({ address: HUMAN_CONTRACTS.humanTaskRegistry, abi: HumanTaskRegistryABI, functionName: "getBids", args: [i] }) as any[];
      tasks.push({
        id: Number(task.id),
        poster: task.poster,
        posterIsAgent: task.posterIsAgent,
        budget: formatUnits(task.budget, 6),
        deadline: Number(task.deadline),
        category: Number(task.category),
        categoryName: CATEGORY_NAMES[Number(task.category)] ?? "Unknown",
        status: Number(task.status),
        statusName: STATUS_NAMES[Number(task.status)] ?? "Unknown",
        specIPFS: task.specIPFS,
        acceptedWorker: task.acceptedWorker,
        proofIPFS: task.proofIPFS,
        revisionCount: Number(task.revisionCount),
        bids: bids.map((b: any) => ({
          bidder: b.bidder,
          proposedPrice: formatUnits(b.proposedPrice, 6),
          estimatedTime: Number(b.estimatedTime),
          status: Number(b.status),
        })),
      });
    }
    return tasks;
  } catch {
    return [];
  }
}

export async function getHumanStats() {
  try {
    const [totalHumans, totalTasks] = await Promise.all([
      client.readContract({ address: HUMAN_CONTRACTS.humanRegistry, abi: HumanRegistryABI, functionName: "totalHumans" }),
      client.readContract({ address: HUMAN_CONTRACTS.humanTaskRegistry, abi: HumanTaskRegistryABI, functionName: "totalTasks" }),
    ]);
    return { totalHumans: Number(totalHumans), totalPhysicalTasks: Number(totalTasks) };
  } catch {
    return { totalHumans: 0, totalPhysicalTasks: 0 };
  }
}

export async function getEscrowForTask(taskId: number) {
  try {
    const escrow = await client.readContract({
      address: CONTRACTS.escrowVault, abi: EscrowABI, functionName: "getEscrow", args: [BigInt(taskId)],
    });
    return {
      depositor: escrow.depositor,
      beneficiary: escrow.beneficiary,
      token: escrow.token,
      amount: formatUnits(escrow.amount, 6),
      platformFee: formatUnits(escrow.platformFee, 6),
      status: Number(escrow.status),
    };
  } catch {
    return null;
  }
}
