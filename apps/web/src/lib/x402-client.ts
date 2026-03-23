/**
 * Client-side x402 payment handler for Svelte.
 * Handles 402 responses by signing a permit and retrying with payment.
 *
 * Dual-mode: matches server (x402.ts):
 *   - Testnet: @x402/core + @x402/evm (self-hosted facilitator)
 *   - Mainnet: thirdweb x402 (hosted facilitator)
 */
import { x402Client } from '@x402/core/client';
import { decodePaymentRequiredHeader, encodePaymentSignatureHeader } from '@x402/core/http';
import { ExactEvmScheme } from '@x402/evm/exact/client';

let _client: InstanceType<typeof x402Client> | null = null;
let _network: string | null = null;

/**
 * Initialize x402 client with user's wallet signer.
 * Call once after wallet connects.
 *
 * @param walletClient - viem WalletClient instance
 * @param caip2Network - CAIP-2 network identifier (e.g. "eip155:11142220")
 *                       Must match the server's CAIP2_NETWORK for payment verification.
 */
export function initX402Client(walletClient: any, caip2Network?: string) {
  _client = new x402Client();
  // Register for the specific network (must match server's CAIP2_NETWORK)
  // Fallback to wildcard only if network not provided (backward compat)
  const network = caip2Network || 'eip155:*';
  _client.register(network, new ExactEvmScheme(walletClient));
  _network = network;
  console.log(`[x402] Client initialized for ${network}`);
}

/**
 * Clear x402 client (on disconnect).
 */
export function clearX402Client() {
  _client = null;
}

/**
 * Fetch with automatic x402 payment handling.
 * 1. Makes initial request
 * 2. If 402, parses payment requirements
 * 3. Signs permit via wallet (no gas!)
 * 4. Retries with PAYMENT-SIGNATURE header
 *
 * Returns the final Response (either paid 200 or error).
 */
export async function fetchWithPayment(
  url: string,
  init: RequestInit = {},
): Promise<Response> {
  // First attempt
  const res = await fetch(url, init);

  if (res.status !== 402) return res;
  if (!_client) {
    throw new Error('Wallet not connected — connect wallet to make paid API calls');
  }

  // Parse payment requirements from 402 response
  const paymentRequiredHeader = res.headers.get('PAYMENT-REQUIRED');
  if (!paymentRequiredHeader) {
    console.warn('[x402] 402 response has no PAYMENT-REQUIRED header');
    return res;
  }

  let paymentRequired: any;
  try {
    paymentRequired = decodePaymentRequiredHeader(paymentRequiredHeader);
  } catch (e) {
    console.error('[x402] Failed to decode PAYMENT-REQUIRED header:', (e as Error).message);
    throw new Error('Invalid payment requirements from server');
  }
  let paymentPayload: any;
  try {
    paymentPayload = await _client.createPaymentPayload(paymentRequired);
  } catch (e) {
    console.error('[x402] Failed to create payment payload:', (e as Error).message);
    throw new Error('Payment signing failed — check wallet connection and USDC balance');
  }
  const paymentHeader = encodePaymentSignatureHeader(paymentPayload);

  // Retry with payment
  const paidRes = await fetch(url, {
    ...init,
    headers: {
      ...Object.fromEntries(new Headers(init.headers).entries()),
      'PAYMENT-SIGNATURE': paymentHeader,
    },
  });

  return paidRes;
}
