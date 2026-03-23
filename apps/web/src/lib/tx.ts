import type { Hex } from 'viem';
import { ERC20_ABI } from '$lib/constants';

interface TxOptions {
	walletClient: any;
	publicClient: any;
	chain: any;
	account: Hex;
	address: Hex;
	abi: readonly any[];
	functionName: string;
	args: any[];
	onStep?: (msg: string) => void;
	feeCurrency?: `0x${string}`;  // Celo CIP-64: pay gas in ERC-20 (USDC)
}

/**
 * Execute a contract write with full lifecycle:
 * 1. Validate wallet connected
 * 2. Write contract (user confirms in wallet)
 * 3. Wait for transaction receipt
 * Returns tx hash on success, throws on failure with clean error message.
 */
export async function executeTx(opts: TxOptions): Promise<Hex> {
	const { walletClient, publicClient, chain, account, address, abi, functionName, args, onStep, feeCurrency } = opts;

	if (!walletClient || !publicClient || !account) {
		throw new Error('Wallet not connected');
	}

	onStep?.(`Confirm ${functionName} in wallet...`);
	const hash = await walletClient.writeContract({
		chain,
		account,
		address,
		abi,
		functionName,
		args,
		...(feeCurrency ? { feeCurrency } : {}),
	});

	onStep?.('Waiting for confirmation...');
	await publicClient.waitForTransactionReceipt({ hash, timeout: 120_000 });

	return hash;
}

/**
 * Ensure ERC-20 allowance is sufficient for a given amount.
 * If current allowance < amount, triggers an approval transaction first.
 */
export async function ensureAllowance(opts: {
	walletClient: any;
	publicClient: any;
	chain: any;
	account: Hex;
	token: Hex;
	spender: Hex;
	amount: bigint;
	abi?: readonly any[];
	onStep?: (msg: string) => void;
	feeCurrency?: `0x${string}`;
}): Promise<void> {
	const { walletClient, publicClient, chain, account, token, spender, amount, onStep, feeCurrency } = opts;
	const abi = opts.abi ?? ERC20_ABI;

	const allowance = (await publicClient.readContract({
		address: token,
		abi,
		functionName: 'allowance',
		args: [account, spender],
	})) as bigint;

	if (allowance >= amount) return;

	onStep?.('Approve token spend — confirm in wallet...');
	const hash = await walletClient.writeContract({
		chain,
		account,
		address: token,
		abi,
		functionName: 'approve',
		args: [spender, amount],
		...(feeCurrency ? { feeCurrency } : {}),
	});

	onStep?.('Waiting for approval...');
	await publicClient.waitForTransactionReceipt({ hash, timeout: 120_000 });
}
