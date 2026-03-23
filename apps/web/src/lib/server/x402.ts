/**
 * x402 Payment Guard for SvelteKit API endpoints.
 *
 * Dual-mode:
 *   - Testnet (default): Self-hosted facilitator via @x402/core + @x402/evm
 *     Works on ANY EVM chain including Celo Sepolia.
 *   - Mainnet (CELO_MAINNET=true): Thirdweb hosted facilitator.
 *     Only supports chains in thirdweb's facilitator list.
 *
 * Dev mode: If no x402 keys are configured, payments are skipped.
 */
import { env } from '$env/dynamic/private';

// ── Pricing ─────────────────────────────────────────────────────

export const X402_PRICES: Record<string, { usd: string; raw: string }> = {
  enrich:   { usd: '0.01',  raw: '10000' },    // $0.01 — 10000 raw (6 decimals)
  chat:     { usd: '0.005', raw: '5000' },      // $0.005
  postTask: { usd: '0.05',  raw: '50000' },     // $0.05
};

export type X402Action = keyof typeof X402_PRICES;

// ── Celo Sepolia USDC (EIP-3009 compatible) ─────────────────────

const CELO_SEPOLIA_USDC = {
  address: '0x01C5C0122039549AD1493B8220cABEdD739BC44E',
  decimals: 6,
  name: 'USDC',
  version: '2',
};

import { CAIP2_NETWORK, CHAIN as _CHAIN } from '$lib/network';
const CELO_SEPOLIA_NETWORK = CAIP2_NETWORK;

// ── Lazy-loaded modules ─────────────────────────────────────────

interface X402Instance {
  mode: 'self-hosted' | 'thirdweb';
  payTo: string;
  // Self-hosted fields
  facilitator?: any;
  // Thirdweb fields
  settlePayment?: any;
  thirdwebFacilitator?: any;
  network?: any;
}

let _cached: X402Instance | null | undefined;

async function initSelfHosted(): Promise<X402Instance | null> {
  const facilitatorKey = env.X402_FACILITATOR_KEY;
  const receiver = env.X402_RECEIVER;
  if (!facilitatorKey || !receiver) return null;

  const { x402Facilitator } = await import('@x402/core/facilitator');
  const { ExactEvmScheme } = await import('@x402/evm/exact/facilitator');
  const { toFacilitatorEvmSigner } = await import('@x402/evm');
  const { createWalletClient, http } = await import('viem');
  const { privateKeyToAccount } = await import('viem/accounts');
  const { publicActions } = await import('viem');

  const account = privateKeyToAccount(facilitatorKey as `0x${string}`);
  const viemClient = createWalletClient({
    account,
    chain: _CHAIN,
    transport: http(),
  }).extend(publicActions);

  const facilitator = new x402Facilitator();
  facilitator.register(
    CELO_SEPOLIA_NETWORK as any,
    new ExactEvmScheme(toFacilitatorEvmSigner(viemClient as any)),
  );

  return { mode: 'self-hosted', payTo: receiver, facilitator };
}

async function initThirdweb(): Promise<X402Instance | null> {
  const secretKey = env.THIRDWEB_SECRET_KEY;
  const serverWallet = env.X402_SERVER_WALLET;
  const receiver = env.X402_RECEIVER;
  if (!secretKey || !serverWallet || !receiver) return null;

  const { settlePayment, facilitator } = await import('thirdweb/x402');
  const { createThirdwebClient, defineChain } = await import('thirdweb');

  const client = createThirdwebClient({ secretKey });
  const fac = facilitator({ client, serverWalletAddress: serverWallet });
  const network = defineChain(42220); // Celo Mainnet

  return { mode: 'thirdweb', payTo: receiver, settlePayment, thirdwebFacilitator: fac, network };
}

async function getX402(): Promise<X402Instance | null> {
  if (_cached !== undefined) return _cached;

  if (env.PUBLIC_CELO_MAINNET === 'true' || env.CELO_MAINNET === 'true') {
    _cached = await initThirdweb();
  } else {
    _cached = await initSelfHosted();
  }
  return _cached;
}

// ── Payment Requirements Header ─────────────────────────────────

function buildPaymentRequiredHeader(resource: string, amount: string, payTo: string): string {
  const payload = {
    x402Version: 2,
    accepts: [{
      scheme: 'exact',
      network: CELO_SEPOLIA_NETWORK,
      maxAmountRequired: amount,
      resource,
      description: 'Aigora AI service',
      mimeType: 'application/json',
      payTo,
      maxTimeoutSeconds: 300,
      asset: CELO_SEPOLIA_USDC.address,
      extra: {
        name: CELO_SEPOLIA_USDC.name,
        version: CELO_SEPOLIA_USDC.version,
        primaryType: 'TransferWithAuthorization',
      },
    }],
    resource: { url: resource },
  };
  return Buffer.from(JSON.stringify(payload)).toString('base64');
}

// ── Self-hosted guard ───────────────────────────────────────────

async function guardSelfHosted(
  request: Request,
  action: X402Action,
  url: URL,
  instance: X402Instance,
): Promise<Response | null> {
  const price = X402_PRICES[action];
  if (!price) return null;

  const paymentHeader = request.headers.get('PAYMENT-SIGNATURE');

  // No payment → return 402 with payment requirements
  if (!paymentHeader) {
    const header = buildPaymentRequiredHeader(url.toString(), price.raw, instance.payTo);
    return new Response(JSON.stringify({}), {
      status: 402,
      headers: {
        'Content-Type': 'application/json',
        'PAYMENT-REQUIRED': header,
      },
    });
  }

  // Has payment → verify + settle
  try {
    const { decodePaymentSignatureHeader } = await import('@x402/core/http');
    const decoded = decodePaymentSignatureHeader(paymentHeader);

    // Build the matching requirements for verification
    const requirements = {
      scheme: 'exact',
      network: CELO_SEPOLIA_NETWORK,
      maxAmountRequired: price.raw,
      resource: url.toString(),
      payTo: instance.payTo,
      maxTimeoutSeconds: 300,
      asset: CELO_SEPOLIA_USDC.address,
      extra: {
        name: CELO_SEPOLIA_USDC.name,
        version: CELO_SEPOLIA_USDC.version,
        primaryType: 'TransferWithAuthorization',
      },
    };

    // Verify payment signature
    const verifyResult = await instance.facilitator.verify(decoded, requirements);
    if (!verifyResult.isValid) {
      console.error('[x402] Verify failed:', verifyResult.invalidReason);
      // Return 402 again so client can retry
      const header = buildPaymentRequiredHeader(url.toString(), price.raw, instance.payTo);
      return new Response(JSON.stringify({ error: 'Payment verification failed', reason: verifyResult.invalidReason }), {
        status: 402,
        headers: { 'Content-Type': 'application/json', 'PAYMENT-REQUIRED': header },
      });
    }

    // Settle payment on-chain (async, don't block response)
    instance.facilitator.settle(decoded, requirements).then((settleResult: any) => {
      if (settleResult.success) {
        console.log('[x402] Settled:', settleResult.transaction);
      } else {
        console.error('[x402] Settlement failed:', settleResult.errorReason);
      }
    }).catch((e: any) => {
      console.error('[x402] Settlement error:', e.message);
    });

    return null; // Payment valid, proceed with handler
  } catch (e: any) {
    console.error('[x402] Guard error:', e.message);
    return new Response(JSON.stringify({ error: 'Payment processing error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

// ── Thirdweb guard (existing, for mainnet) ──────────────────────

async function guardThirdweb(
  request: Request,
  action: X402Action,
  url: URL,
  instance: X402Instance,
): Promise<Response | null> {
  const paymentData =
    request.headers.get('X-PAYMENT') ||
    request.headers.get('PAYMENT-SIGNATURE');

  const result = await instance.settlePayment({
    resourceUrl: url.toString(),
    method: request.method,
    paymentData,
    payTo: instance.payTo,
    network: instance.network,
    price: X402_PRICES[action].usd,
    facilitator: instance.thirdwebFacilitator,
    routeConfig: {
      description: `Aigora: ${action}`,
      mimeType: 'application/json',
    },
  });

  if (result.status === 200) return null;

  return new Response(JSON.stringify(result.responseBody), {
    status: result.status,
    headers: { ...Object.fromEntries(Object.entries(result.responseHeaders || {})), 'Content-Type': 'application/json' },
  });
}

// ── Public API ──────────────────────────────────────────────────

/**
 * Guard an API endpoint with x402 payment.
 * Returns null if payment is valid (proceed with handler).
 * Returns a Response if payment is needed (402) or failed.
 */
export async function guardX402(
  request: Request,
  action: X402Action,
  url: URL,
): Promise<Response | null> {
  const x402 = await getX402();
  if (!x402) return null; // No keys configured → dev mode passthrough

  if (x402.mode === 'self-hosted') {
    return guardSelfHosted(request, action, url, x402);
  }
  return guardThirdweb(request, action, url, x402);
}

/**
 * Check if x402 is enabled (any payment keys configured).
 */
export async function isX402Enabled(): Promise<boolean> {
  return !!(await getX402());
}
