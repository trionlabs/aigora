import type { PublicClient, WalletClient, Account, Chain, Abi } from "viem";

export interface ContractContext {
  publicClient: PublicClient;
  walletClient: WalletClient;
  account: Account;
  chain: Chain;
  feeCurrency?: `0x${string}`;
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
  const txParams: any = {
    ...params,
    chain: ctx.chain,
    account: ctx.account,
  };

  // Celo fee currency support — pay gas in USDC/stablecoins
  if (ctx.feeCurrency) {
    txParams.feeCurrency = ctx.feeCurrency;
  }

  const hash = await ctx.walletClient.writeContract(txParams);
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
