/**
 * On-chain x402 payment verification.
 * Checks Celo USDC Transfer events to verify beacon-reported payments.
 *
 * Fire-and-forget: called after inserting a payment record.
 * If verification succeeds, updates the record's tx_hash.
 * If it fails (RPC down, no match), the payment stays recorded but unverified.
 */
import { createPublicClient, http, type PublicClient } from 'viem';

let _client: PublicClient | undefined;

function getClient(): PublicClient {
  if (_client) return _client;
  // Celo Sepolia forno; override with CELO_RPC_URL if set
  const rpcUrl =
    (typeof process !== 'undefined' && process.env?.CELO_RPC_URL) ||
    'https://forno.celo-sepolia.celo-testnet.org';
  _client = createPublicClient({ transport: http(rpcUrl) });
  return _client;
}

/**
 * Verify a x402 payment by checking USDC Transfer logs on-chain.
 * Returns the matching tx hash if found, null otherwise.
 */
export async function verifyPaymentOnChain(params: {
  payer: string;
  payee: string;
  amountRaw: bigint;
  usdcAddress: string;
}): Promise<{ verified: boolean; txHash?: string; blockNumber?: bigint }> {
  try {
    const client = getClient();

    const currentBlock = await client.getBlockNumber();
    // Celo ~5s blocks; 100 blocks ≈ 8 minutes — generous search window
    const searchRange = 100n;
    const fromBlock = currentBlock > searchRange ? currentBlock - searchRange : 0n;

    const logs = await client.getLogs({
      address: params.usdcAddress as `0x${string}`,
      event: {
        type: 'event',
        name: 'Transfer',
        inputs: [
          { type: 'address', name: 'from', indexed: true },
          { type: 'address', name: 'to', indexed: true },
          { type: 'uint256', name: 'value', indexed: false },
        ],
      },
      args: {
        from: params.payer as `0x${string}`,
        to: params.payee as `0x${string}`,
      },
      fromBlock,
      toBlock: currentBlock,
    });

    // Find matching transfer (exact amount or within 1% tolerance for fee variations)
    const match = logs.find((log) => {
      const value = (log.args as Record<string, unknown>).value as bigint;
      return (
        value === params.amountRaw ||
        (value > (params.amountRaw * 99n) / 100n &&
          value < (params.amountRaw * 101n) / 100n)
      );
    });

    if (match) {
      return {
        verified: true,
        txHash: match.transactionHash ?? undefined,
        blockNumber: match.blockNumber ?? undefined,
      };
    }

    return { verified: false };
  } catch (e) {
    console.warn('[x402-verify] On-chain verification failed:', (e as Error).message);
    return { verified: false };
  }
}
