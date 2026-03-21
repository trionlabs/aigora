import type { Account } from "viem";

interface PaymentRequirements {
  scheme: string;
  network: string;
  token: string;
  amount: string;
  receiver: string;
  description: string;
}

/**
 * Wraps fetch with x402 payment handling.
 * If a 402 response is received, signs a payment and retries.
 */
export function createX402Fetch(account: Account) {
  return async function x402Fetch(
    url: string,
    init?: RequestInit
  ): Promise<Response> {
    // First attempt without payment
    const res = await fetch(url, init);

    if (res.status !== 402) {
      return res;
    }

    // Parse payment requirements
    const body = await res.json();
    const requirements: PaymentRequirements =
      body.paymentRequirements;

    if (!requirements) {
      throw new Error("402 response missing payment requirements");
    }

    // Sign payment (ERC-2612 permit style)
    // In production: use viem to sign a permit for the token transfer
    const payment = {
      from: account.address,
      to: requirements.receiver,
      amount: requirements.amount,
      token: requirements.token,
      signature: "0x" + "00".repeat(65), // placeholder - real impl signs with account
      timestamp: Date.now(),
    };

    // Retry with payment header
    const paidRes = await fetch(url, {
      ...init,
      headers: {
        ...init?.headers,
        "X-Payment": JSON.stringify(payment),
      },
    });

    return paidRes;
  };
}
