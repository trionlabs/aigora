import {
  createPublicClient,
  createWalletClient,
  http,
  type PublicClient,
  type WalletClient,
  type Chain,
} from "viem";
import { celo } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
import { AgentManager } from "./agents";
import { TaskManager } from "./tasks";
import { ReputationManager } from "./reputation";
import { IPFSManager } from "./ipfs";
import { HumanManager } from "./humans";
import { HumanTaskManager } from "./humanTasks";
import { KYCManager } from "./kyc";
import type { AigoraConfig } from "./config";
import type { ContractContext } from "./helpers";

// Celo Sepolia chain definition (not yet in viem/chains)
const celoSepolia: Chain = {
  id: 11142220,
  name: "Celo Sepolia",
  nativeCurrency: { name: "Celo", symbol: "CELO", decimals: 18 },
  rpcUrls: {
    default: { http: ["https://forno.celo-sepolia.celo-testnet.org/"] },
  },
  blockExplorers: {
    default: { name: "Celoscan", url: "https://sepolia.celoscan.io" },
  },
};

export class AigoraClient {
  public agents: AgentManager;
  public tasks: TaskManager;
  public reputation: ReputationManager;
  public ipfs: IPFSManager;
  public humans: HumanManager;
  public humanTasks: HumanTaskManager;
  public kyc: KYCManager;

  public readonly publicClient: PublicClient;
  public readonly walletClient: WalletClient;
  public readonly config: AigoraConfig;

  constructor(config: AigoraConfig) {
    this.config = config;
    const account = privateKeyToAccount(config.privateKey);
    const chain = this.resolveChain(config.rpcUrl);

    this.publicClient = createPublicClient({
      chain,
      transport: http(config.rpcUrl),
    });

    this.walletClient = createWalletClient({
      account,
      chain,
      transport: http(config.rpcUrl),
    });

    const ctx: ContractContext = {
      publicClient: this.publicClient,
      walletClient: this.walletClient,
      account,
      chain,
      feeCurrency: config.feeCurrency,
    };

    this.agents = new AgentManager(ctx, config.contracts);
    this.tasks = new TaskManager(ctx, config.contracts);
    this.reputation = new ReputationManager(ctx, config.contracts);
    this.ipfs = new IPFSManager(config.pinataApiKey || "", config.pinataGateway);
    this.humans = new HumanManager(ctx, config.contracts);
    this.humanTasks = new HumanTaskManager(ctx, config.contracts);
    this.kyc = new KYCManager(ctx, config.contracts);
  }

  get address(): `0x${string}` {
    return this.walletClient.account!.address;
  }

  private resolveChain(rpcUrl: string): Chain {
    if (rpcUrl.includes("celo-sepolia") || rpcUrl.includes("11142220")) {
      return celoSepolia;
    }
    return celo;
  }
}
