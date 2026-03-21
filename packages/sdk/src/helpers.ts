import type { PublicClient, WalletClient, Account, Chain, Abi } from "viem";

export interface ContractContext {
  publicClient: PublicClient;
  walletClient: WalletClient;
  account: Account;
  chain: Chain;
}

export async function writeContract(
  ctx: ContractContext,
  params: {
    address: `0x${string}`;
    abi: Abi;
    functionName: string;
    args?: readonly unknown[];
  }
): Promise<`0x${string}`> {
  const hash = await ctx.walletClient.writeContract({
    ...params,
    chain: ctx.chain,
    account: ctx.account,
  } as any);
  return hash;
}

export async function writeAndWait(
  ctx: ContractContext,
  params: {
    address: `0x${string}`;
    abi: Abi;
    functionName: string;
    args?: readonly unknown[];
  }
) {
  const hash = await writeContract(ctx, params);
  return ctx.publicClient.waitForTransactionReceipt({ hash });
}
