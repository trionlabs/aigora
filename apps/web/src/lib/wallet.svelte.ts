import {
  createWalletClient,
  createPublicClient,
  custom,
  http,
  type WalletClient,
  type PublicClient,
  type Chain,
  type Hex,
} from "viem";

const celoSepolia: Chain = {
  id: 11142220,
  name: "Celo Sepolia",
  nativeCurrency: { name: "Celo", symbol: "CELO", decimals: 18 },
  rpcUrls: {
    default: { http: ["https://forno.celo-sepolia.celo-testnet.org/"] },
  },
  blockExplorers: {
    default: {
      name: "Blockscout",
      url: "https://celo-sepolia.blockscout.com",
    },
  },
};

// Reactive wallet state using Svelte 5 runes
let address = $state<Hex | null>(null);
let chainId = $state<number | null>(null);
let isConnected = $state(false);
let walletClient = $state<WalletClient | null>(null);
let publicClient = $state<PublicClient | null>(null);
let isConnecting = $state(false);
let error = $state<string | null>(null);

function getProvider(): any | null {
  if (typeof window === "undefined") return null;
  return (window as any).ethereum ?? null;
}

async function connect(): Promise<void> {
  const provider = getProvider();
  if (!provider) {
    error = "No wallet detected. Install MetaMask or Rabby.";
    return;
  }

  isConnecting = true;
  error = null;

  try {
    const accounts = (await provider.request({
      method: "eth_requestAccounts",
    })) as Hex[];

    if (!accounts.length) {
      error = "No accounts returned.";
      return;
    }

    const currentChainId = Number(
      await provider.request({ method: "eth_chainId" })
    );

    // Switch to Celo Sepolia if needed
    if (currentChainId !== celoSepolia.id) {
      try {
        await provider.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: `0x${celoSepolia.id.toString(16)}` }],
        });
      } catch (switchError: any) {
        if (switchError.code === 4902) {
          await provider.request({
            method: "wallet_addEthereumChain",
            params: [
              {
                chainId: `0x${celoSepolia.id.toString(16)}`,
                chainName: celoSepolia.name,
                nativeCurrency: celoSepolia.nativeCurrency,
                rpcUrls: celoSepolia.rpcUrls.default.http,
                blockExplorerUrls: [celoSepolia.blockExplorers!.default.url],
              },
            ],
          });
        } else {
          throw switchError;
        }
      }
    }

    walletClient = createWalletClient({
      account: accounts[0],
      chain: celoSepolia,
      transport: custom(provider),
    });

    publicClient = createPublicClient({
      chain: celoSepolia,
      transport: http(celoSepolia.rpcUrls.default.http[0]),
    });

    address = accounts[0];
    chainId = celoSepolia.id;
    isConnected = true;

    // Listen for account/chain changes
    provider.on("accountsChanged", (accs: Hex[]) => {
      if (accs.length === 0) {
        disconnect();
      } else {
        address = accs[0];
      }
    });

    provider.on("chainChanged", () => {
      // Reload on chain change for simplicity
      window.location.reload();
    });
  } catch (e: any) {
    error = e.message || "Failed to connect wallet.";
  } finally {
    isConnecting = false;
  }
}

function disconnect(): void {
  address = null;
  chainId = null;
  isConnected = false;
  walletClient = null;
  publicClient = null;
  error = null;
}

function shortAddress(addr: Hex | null): string {
  if (!addr) return "";
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

export const wallet = {
  get address() { return address; },
  get chainId() { return chainId; },
  get isConnected() { return isConnected; },
  get isConnecting() { return isConnecting; },
  get walletClient() { return walletClient; },
  get publicClient() { return publicClient; },
  get error() { return error; },
  get shortAddress() { return shortAddress(address); },
  connect,
  disconnect,
  chain: celoSepolia,
};
