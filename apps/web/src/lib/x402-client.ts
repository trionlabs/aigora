/**
 * Client-side x402 payment handler for Svelte.
 * Handles 402 responses by signing a permit and retrying with payment.
 */
import { x402Client } from '@x402/core/client';
import { decodePaymentRequiredHeader, encodePaymentSignatureHeader } from '@x402/core/http';
import { ExactEvmScheme } from '@x402/evm/exact/client';

let _client: InstanceType<typeof x402Client> | null = null;

/**
 * Initialize x402 client with user's wallet signer.
 * Call once after wallet connects.
 */
export function initX402Client(walletClient: any) {
  _client = new x402Client();
  _client.register('eip155:*', new ExactEvmScheme(walletClient));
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
  if (!paymentRequiredHeader) return res;

  const paymentRequired = decodePaymentRequiredHeader(paymentRequiredHeader);
  const paymentPayload = await _client.createPaymentPayload(paymentRequired);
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
