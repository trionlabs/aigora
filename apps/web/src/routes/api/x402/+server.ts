// @deprecated — this test endpoint has no client consumers. Kept for reference; safe to delete.
import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { env } from "$env/dynamic/private";
import { isRateLimited } from "$lib/server/rate-limit";
import { CHAIN } from "$lib/network";

// Lazy singleton — cache the promise to prevent thundering-herd on concurrent requests
let _initPromise: Promise<{
  settlePayment: any;
  thirdwebFacilitator: any;
  chain: any;
  serverWallet: `0x${string}`;
}> | null = null;

function getX402() {
  if (_initPromise) return _initPromise;
  _initPromise = (async () => {
    const { settlePayment, facilitator } = await import("thirdweb/x402");
    const { createThirdwebClient } = await import("thirdweb");
    const { defineChain } = await import("thirdweb/chains");
    const chain = defineChain(CHAIN.id);

    const secretKey = env.THIRDWEB_SECRET_KEY;
    if (!secretKey) throw new Error("THIRDWEB_SECRET_KEY not configured");

    const serverWallet = env.X402_SERVER_WALLET as `0x${string}`;
    if (!serverWallet) throw new Error("X402_SERVER_WALLET not configured");

    const client = createThirdwebClient({ secretKey });
    const thirdwebFacilitator = facilitator({ client, serverWalletAddress: serverWallet });

    return { settlePayment, thirdwebFacilitator, chain, serverWallet };
  })().catch((e) => {
    _initPromise = null; // allow retry on transient failures
    throw e;
  });
  return _initPromise;
}

const PRICE = "0.01";

async function handleX402(request: Request, url: URL, method: string, getClientAddress: () => string) {
  if (isRateLimited(getClientAddress(), 20)) {
    return json({ error: "Rate limit exceeded" }, { status: 429 });
  }
  const paymentData =
    request.headers.get("X-PAYMENT") ||
    request.headers.get("PAYMENT-SIGNATURE") ||
    null;

  try {
    const { settlePayment, thirdwebFacilitator, chain, serverWallet } = await getX402();

    const result = await settlePayment({
      resourceUrl: url.toString(),
      method,
      paymentData,
      payTo: serverWallet,
      network: chain,
      price: PRICE,
      facilitator: thirdwebFacilitator,
      routeConfig: {
        description: `Aigora agent API (${method})`,
        mimeType: "application/json",
      },
    });

    if (result.status === 200) {
      const body = method === "POST"
        ? await request.json().catch(() => ({}))
        : undefined;

      return json({
        status: "paid",
        settledOnChain: true,
        timestamp: new Date().toISOString(),
        ...(body ? { input: body } : {}),
      });
    }

    return json(result.responseBody, {
      status: result.status,
      headers: result.responseHeaders,
    });
  } catch (err) {
    const message = (err as Error).message;
    if (message.includes("not configured")) {
      return json({ error: "Payment service unavailable" }, { status: 503 });
    }
    console.error('[x402] payment failed:', message);
    return json({ error: "Payment processing failed" }, { status: 500 });
  }
}

export const GET: RequestHandler = ({ request, url, getClientAddress }) => handleX402(request, url, "GET", getClientAddress);
export const POST: RequestHandler = ({ request, url, getClientAddress }) => handleX402(request, url, "POST", getClientAddress);
