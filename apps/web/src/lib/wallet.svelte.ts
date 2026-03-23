import {
  createWalletClient,
  createPublicClient,
  custom,
  http,
  type WalletClient,
  type PublicClient,
  type Hex,
} from "viem";
import { initX402Client, clearX402Client } from "./x402-client";
import { CHAIN, CAIP2_NETWORK } from "$lib/network";

const targetChain = CHAIN;

let address = $state<Hex | null>(null);
let chainId = $state<number | null>(null);
let isConnected = $derived(address !== null);
let walletClient = $state<WalletClient | null>(null);
let publicClient = $state<PublicClient | null>(null);
let isConnecting = $state(false);
let error = $state<string | null>(null);

// Store listener refs for cleanup
let accountsHandler: ((accs: Hex[]) => void) | null = null;
let chainHandler: (() => void) | null = null;
let activeProvider: any = null;

function getProvider(): any | null {
  if (typeof window === "undefined") return null;
  return (window as any).ethereum ?? null;
}

async function createAuthSession(addr: Hex, provider: any): Promise<void> {
  try {
    const timestamp = Date.now();
    const message = `Aigora session: ${addr.toLowerCase()}:${timestamp}`;
    const signature = await provider.request({
      method: 'personal_sign',
      params: [message, addr],
    });
    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ address: addr, signature, timestamp }),
    });
    if (!res.ok) console.warn('Session creation returned', res.status);
  } catch (e: any) {
    console.warn('Session creation failed:', e.message);
  }
}

function removeListeners() {
  if (activeProvider && accountsHandler) {
    activeProvider.removeListener("accountsChanged", accountsHandler);
  }
  if (activeProvider && chainHandler) {
    activeProvider.removeListener("chainChanged", chainHandler);
  }
  accountsHandler = null;
  chainHandler = null;
  activeProvider = null;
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

    if (currentChainId !== targetChain.id) {
      const chainIdHex = `0x${targetChain.id.toString(16)}`;
      try {
        await provider.request({
          method: "wallet_addEthereumChain",
          params: [{
            chainId: chainIdHex,
            chainName: targetChain.name,
            nativeCurrency: targetChain.nativeCurrency,
            rpcUrls: [targetChain.rpcUrls.default.http[0]],
            blockExplorerUrls: [targetChain.blockExplorers.default.url],
          }],
        });
      } catch (addError: any) {
        if (addError.code === 4001) throw addError;
        await provider.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: chainIdHex }],
        });
      }
    }

    walletClient = createWalletClient({
      account: accounts[0],
      chain: targetChain,
      transport: custom(provider),
    });

    publicClient = createPublicClient({
      chain: targetChain,
      transport: http(targetChain.rpcUrls.default.http[0]),
    }) as unknown as PublicClient;

    address = accounts[0];
    chainId = targetChain.id;

    // Create authenticated session (sign message → verify on server → set cookie)
    await createAuthSession(accounts[0], provider);

    // Init x402 client for micropayments (uses wallet's viem signer)
    // Must pass CAIP2_NETWORK so client registers for the same chain as server
    try {
      initX402Client(walletClient, CAIP2_NETWORK);
    } catch (e) {
      console.warn('[wallet] x402 init failed (non-fatal):', (e as Error).message);
    }

    // Clean up any previous listeners before adding new ones
    removeListeners();

    accountsHandler = (accs: Hex[]) => {
      if (accs.length === 0) disconnect();
      else {
        address = accs[0];
        createAuthSession(accs[0], provider);
        // Re-init x402 with new account's signer
        if (walletClient) {
          try { initX402Client(walletClient, CAIP2_NETWORK); } catch {}
        }
      }
    };
    chainHandler = () => window.location.reload();

    activeProvider = provider;
    provider.on("accountsChanged", accountsHandler);
    provider.on("chainChanged", chainHandler);
  } catch (e: any) {
    error = e.message || "Failed to connect wallet.";
  } finally {
    isConnecting = false;
  }
}

function disconnect(): void {
  removeListeners();
  address = null;
  chainId = null;
  walletClient = null;
  publicClient = null;
  error = null;
  clearX402Client();
  fetch('/api/auth', { method: 'DELETE' }).catch(() => {});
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
  chain: targetChain,
};
