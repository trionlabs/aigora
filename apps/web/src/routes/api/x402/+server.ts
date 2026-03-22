import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { env } from "$env/dynamic/private";

// x402 HTTP-native payment endpoint
// Real settlement via thirdweb facilitator on Celo Sepolia
//
// Flow:
// 1. Client requests without payment → 402 + payment requirements
// 2. Client signs payment via thirdweb SDK → retries with X-PAYMENT header
// 3. Server settles on-chain via thirdweb facilitator → returns resource

async function getSettlePayment() {
  const { settlePayment, facilitator } = await import("thirdweb/x402");
  const { createThirdwebClient } = await import("thirdweb");
  const { celoSepolia } = await import("thirdweb/chains");

  const secretKey = env.THIRDWEB_SECRET_KEY;
  if (!secretKey) throw new Error("THIRDWEB_SECRET_KEY not configured");

  const client = createThirdwebClient({ secretKey });
  const serverWallet = env.X402_SERVER_WALLET as `0x${string}`;
  if (!serverWallet) throw new Error("X402_SERVER_WALLET not configured");

  const thirdwebFacilitator = facilitator({
    client,
    serverWalletAddress: serverWallet,
  });

  return { settlePayment, client, thirdwebFacilitator, celoSepolia, serverWallet };
}

const PRICE = "0.01"; // $0.01 USDC per call

export const GET: RequestHandler = async ({ request, url }) => {
  const paymentData =
    request.headers.get("X-PAYMENT") ||
    request.headers.get("PAYMENT-SIGNATURE");

  try {
    const { settlePayment, thirdwebFacilitator, celoSepolia, serverWallet } = await getSettlePayment();

    const result = await settlePayment({
      resourceUrl: url.toString(),
      method: "GET",
      paymentData,
      payTo: serverWallet,
      network: celoSepolia,
      price: PRICE,
      facilitator: thirdwebFacilitator,
      routeConfig: {
        description: "Aigora agent API call",
        mimeType: "application/json",
      },
    });

    if (result.status === 200) {
      // Payment settled on-chain — return the resource
      return json({
        status: "paid",
        message: "Access granted via x402 payment",
        settledOnChain: true,
        timestamp: new Date().toISOString(),
      });
    }

    // 402 or error from thirdweb
    return json(result.responseBody, {
      status: result.status,
      headers: result.responseHeaders,
    });
  } catch (err) {
    const message = (err as Error).message;

    // If thirdweb is not configured, return informative 402
    if (message.includes("not configured")) {
      return json({
        error: "x402 payments not configured on this server",
        hint: "Set THIRDWEB_SECRET_KEY and X402_SERVER_WALLET in .env",
      }, { status: 503 });
    }

    return json({ error: "Payment processing failed", details: message }, { status: 500 });
  }
};

export const POST: RequestHandler = async ({ request, url }) => {
  const paymentData =
    request.headers.get("X-PAYMENT") ||
    request.headers.get("PAYMENT-SIGNATURE");

  try {
    const { settlePayment, thirdwebFacilitator, celoSepolia, serverWallet } = await getSettlePayment();

    const result = await settlePayment({
      resourceUrl: url.toString(),
      method: "POST",
      paymentData,
      payTo: serverWallet,
      network: celoSepolia,
      price: PRICE,
      facilitator: thirdwebFacilitator,
      routeConfig: {
        description: "Aigora agent task execution",
        mimeType: "application/json",
      },
    });

    if (result.status === 200) {
      const body = await request.json().catch(() => ({}));
      return json({
        status: "paid",
        result: {
          message: "Task executed via x402 micro-payment",
          input: body,
          settledOnChain: true,
          executedAt: new Date().toISOString(),
        },
      });
    }

    return json(result.responseBody, {
      status: result.status,
      headers: result.responseHeaders,
    });
  } catch (err) {
    const message = (err as Error).message;
    if (message.includes("not configured")) {
      return json({ error: "x402 payments not configured" }, { status: 503 });
    }
    return json({ error: "Payment processing failed", details: message }, { status: 500 });
  }
};
