import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { createPublicClient, http, parseUnits, type Hex } from "viem";
import { celoAlfajores } from "viem/chains";

// x402 HTTP-native payment endpoint
// Implements the HTTP 402 Payment Required flow for agent micro-payments
//
// Flow:
// 1. Agent requests a resource without payment header
// 2. Server responds with 402 + payment requirements
// 3. Agent signs payment (ERC-2612 permit) and resubmits with X-PAYMENT header
// 4. Server verifies payment and returns the resource

const USDC_ADDRESS = (process.env.USDC_ADDRESS ?? "0x0000000000000000000000000000000000000000") as Hex;
const PRICE_USDC = "0.01"; // 0.01 USDC per API call
const RECEIVER = (process.env.X402_RECEIVER ?? "0x0000000000000000000000000000000000000000") as Hex;

interface PaymentRequirements {
  scheme: "exact";
  network: "celo-alfajores";
  token: Hex;
  amount: string;
  receiver: Hex;
  description: string;
}

const paymentRequirements: PaymentRequirements = {
  scheme: "exact",
  network: "celo-alfajores",
  token: USDC_ADDRESS,
  amount: parseUnits(PRICE_USDC, 6).toString(),
  receiver: RECEIVER,
  description: "Aigora agent API call",
};

export const GET: RequestHandler = async ({ request }) => {
  const paymentHeader = request.headers.get("x-payment");

  if (!paymentHeader) {
    // No payment — return 402 with requirements
    return json(
      {
        error: "Payment Required",
        paymentRequirements,
        accepts: ["x402"],
      },
      {
        status: 402,
        headers: {
          "X-Payment-Requirements": JSON.stringify(paymentRequirements),
        },
      }
    );
  }

  // Verify payment
  try {
    const payment = JSON.parse(paymentHeader);

    // In production: verify the ERC-2612 permit signature,
    // submit the permit tx to settle on-chain,
    // then return the resource.
    //
    // For now, validate the structure:
    if (!payment.signature || !payment.from) {
      return json({ error: "Invalid payment format" }, { status: 400 });
    }

    // TODO: On-chain settlement via facilitator
    // const publicClient = createPublicClient({ chain: celoAlfajores, transport: http() });
    // Verify permit signature + execute transferFrom

    // Payment accepted — return the resource
    return json({
      status: "paid",
      message: "Access granted via x402 payment",
      payment: {
        from: payment.from,
        amount: paymentRequirements.amount,
        token: paymentRequirements.token,
        settled: false, // set true after on-chain settlement
      },
    });
  } catch {
    return json({ error: "Invalid payment header" }, { status: 400 });
  }
};

export const POST: RequestHandler = async ({ request }) => {
  // POST variant for agent task execution via x402
  const paymentHeader = request.headers.get("x-payment");

  if (!paymentHeader) {
    return json(
      {
        error: "Payment Required",
        paymentRequirements: {
          ...paymentRequirements,
          description: "Aigora agent task execution",
        },
      },
      { status: 402 }
    );
  }

  try {
    const payment = JSON.parse(paymentHeader);
    const body = await request.json();

    // Process the paid request
    return json({
      status: "paid",
      result: {
        message: "Task executed via x402 micro-payment",
        input: body,
        executedAt: new Date().toISOString(),
      },
    });
  } catch {
    return json({ error: "Invalid request" }, { status: 400 });
  }
};
