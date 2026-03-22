/**
 * Shared x402 payment helpers for SvelteKit API endpoints.
 * Uses thirdweb facilitator for on-chain settlement on Celo.
 */
import { env } from '$env/dynamic/private';

// Lazy-loaded thirdweb modules (heavy dependency, don't load at startup)
let _cached: Awaited<ReturnType<typeof initX402>> | null = null;

async function initX402() {
  const { settlePayment, facilitator } = await import('thirdweb/x402');
  const { createThirdwebClient } = await import('thirdweb');
  const { defineChain } = await import('thirdweb');

  const secretKey = env.THIRDWEB_SECRET_KEY;
  if (!secretKey) return null;

  const serverWallet = env.X402_SERVER_WALLET as `0x${string}`;
  const receiver = env.X402_RECEIVER as `0x${string}`;
  if (!serverWallet || !receiver) return null;

  // Use defineChain for Celo Sepolia (more reliable than named export)
  const network = env.CELO_MAINNET === 'true'
    ? defineChain(42220)       // Celo Mainnet
    : defineChain(11142220);   // Celo Sepolia

  const client = createThirdwebClient({ secretKey });
  const fac = facilitator({ client, serverWalletAddress: serverWallet });

  return { settlePayment, facilitator: fac, network, payTo: receiver };
}

async function getX402() {
  if (!_cached) _cached = await initX402();
  return _cached;
}

// Pricing table (USDC amounts as strings)
export const X402_PRICES = {
  enrich: '0.01',    // $0.01 — AI spec generation
  chat: '0.005',     // $0.005 — AI chat message
  postTask: '0.05',  // $0.05 — on-chain task posting
} as const;

export type X402Action = keyof typeof X402_PRICES;

/**
 * Guard an API endpoint with x402 payment.
 * Returns null if payment is valid (proceed with handler).
 * Returns a Response if payment is needed (402) or failed.
 * Returns 'skip' if x402 is not configured (dev mode passthrough).
 */
export async function guardX402(
  request: Request,
  action: X402Action,
  url: URL,
): Promise<Response | null> {
  const x402 = await getX402();

  // If x402 not configured, skip payment (dev mode)
  if (!x402) return null;

  const paymentData =
    request.headers.get('X-PAYMENT') ||
    request.headers.get('PAYMENT-SIGNATURE');

  const result = await x402.settlePayment({
    resourceUrl: url.toString(),
    method: request.method,
    paymentData,
    payTo: x402.payTo,
    network: x402.network,
    price: X402_PRICES[action],
    facilitator: x402.facilitator,
    routeConfig: {
      description: `Aigora: ${action}`,
      mimeType: 'application/json',
    },
  });

  if (result.status === 200) return null; // Payment OK, proceed

  // Return 402 or error response
  return new Response(JSON.stringify(result.responseBody), {
    status: result.status,
    headers: { ...Object.fromEntries(Object.entries(result.responseHeaders || {})), 'Content-Type': 'application/json' },
  });
}

/**
 * Check if x402 is enabled (env vars configured).
 */
export async function isX402Enabled(): Promise<boolean> {
  return !!(await getX402());
}
