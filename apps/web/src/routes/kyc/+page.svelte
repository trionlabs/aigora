<script lang="ts">
	import QRCode from 'qrcode';
	import { onDestroy } from 'svelte';
	import { wallet } from '$lib/wallet.svelte';
	import { executeTx } from '$lib/tx';
	import { KYC_GATEWAY } from '$lib/addresses';

	const LINK_SELF_AGENT_ABI = [
		{
			name: 'linkSelfAgent',
			type: 'function',
			stateMutability: 'nonpayable',
			inputs: [{ name: 'selfAgentId', type: 'uint256' }],
			outputs: [],
		},
	] as const;

	let walletAddress = $state('');
	let agentName = $state('');
	let step = $state<'start' | 'scanning' | 'verified' | 'linking' | 'linked' | 'error'>('start');
	let error = $state('');
	let qrDataUrl = $state<string | null>(null);
	let deepLink = $state<string | null>(null);
	let currentToken = $state<string | null>(null);
	let selfAgentId = $state<string | null>(null);
	let pollInterval: ReturnType<typeof setInterval> | null = null;
	let linkStep = $state('');
	let linkError = $state<string | null>(null);
	let sessionAddress = $state(''); // address used when Self session was created

	// Auto-fill wallet address from connected wallet
	$effect(() => {
		if (wallet.address && !walletAddress) {
			walletAddress = wallet.address;
		}
	});

	// Cleanup polling on component unmount
	onDestroy(() => stopPolling());

	async function startVerification() {
		const addr = wallet.address || walletAddress;
		if (!addr?.startsWith('0x') || !agentName) {
			error = 'Enter agent name and wallet address';
			return;
		}
		walletAddress = addr;
		sessionAddress = addr; // remember which address the Self session is for
		error = '';
		step = 'scanning';

		const res = await fetch('/api/kyc/session', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ agentName, humanAddress: walletAddress, level: 2 }),
		});

		if (!res.ok) {
			error = 'Failed to create verification session';
			step = 'error';
			return;
		}

		const data = await res.json();
		currentToken = data.sessionToken;
		deepLink = data.deepLink;
		try {
			qrDataUrl = await QRCode.toDataURL(data.deepLink, { width: 280, margin: 2 });
		} catch {
			error = 'Failed to generate QR code';
			step = 'error';
			return;
		}
		startPolling();
	}

	function startPolling() {
		if (pollInterval) clearInterval(pollInterval);
		pollInterval = setInterval(async () => {
			if (!currentToken) return;

			try {
				const res = await fetch(`/api/kyc/status?token=${currentToken}`);
				const data = await res.json();

				if (data.sessionToken) currentToken = data.sessionToken;

				if (data.status === 'verified') {
					selfAgentId = String(data.agentId);
					step = 'verified';
					stopPolling();
				} else if (data.status === 'failed' || data.status === 'expired') {
					error = data.status === 'expired' ? 'Session expired (30 min)' : 'Verification failed';
					step = 'error';
					stopPolling();
				}
			} catch {
				// Network error during poll — silently retry on next interval
			}
		}, 5000);
	}

	function stopPolling() {
		if (pollInterval) { clearInterval(pollInterval); pollInterval = null; }
	}

	// Detect wallet mismatch: Self session was for one address, but wallet is different
	let addressMismatch = $derived(
		wallet.address && sessionAddress &&
		wallet.address.toLowerCase() !== sessionAddress.toLowerCase()
	);

	async function linkOnChain() {
		if (!selfAgentId) return;
		if (!wallet.walletClient || !wallet.publicClient || !wallet.address) {
			linkError = 'Connect your wallet first';
			return;
		}
		if (addressMismatch) {
			linkError = `Wallet (${wallet.shortAddress}) does not match the address used for verification (${sessionAddress.slice(0,6)}...${sessionAddress.slice(-4)}). Switch wallet or start over.`;
			return;
		}
		step = 'linking';
		linkError = null;
		try {
			await executeTx({
				walletClient: wallet.walletClient,
				publicClient: wallet.publicClient,
				chain: wallet.chain,
				account: wallet.address,
				address: KYC_GATEWAY,
				abi: LINK_SELF_AGENT_ABI,
				functionName: 'linkSelfAgent',
				args: [BigInt(selfAgentId)],
				onStep: (msg) => { linkStep = msg; },
			});
			step = 'linked';
		} catch (e: any) {
			const msg = e.shortMessage || e.message || '';
			if (msg.includes('AlreadyVerified')) {
				step = 'linked'; // already verified on-chain, show success
			} else {
				linkError = msg || 'Linking failed';
				step = 'verified';
			}
		}
	}

	function reset() {
		stopPolling();
		step = 'start';
		error = '';
		qrDataUrl = null;
		deepLink = null;
		selfAgentId = null;
		currentToken = null;
		linkError = null;
		linkStep = '';
		sessionAddress = '';
		walletAddress = '';
	}
</script>

<div class="space-y-6 max-w-lg">
	<div class="flex items-baseline justify-between border-b border-border pb-3">
		<h1 class="text-lg font-bold text-accent">Agent KYC</h1>
		<span class="text-[10px] text-text-dim">Self Protocol ZK verification</span>
	</div>

	<p class="text-xs text-text-dim leading-relaxed">
		Verify your identity with a zero-knowledge passport proof. Your passport data never leaves your phone.
		After verification, link your Self Agent ID on-chain to complete KYC.
	</p>

	{#if step === 'start'}
		<div class="space-y-4">
			<div>
				<label for="agentName" class="block text-[10px] text-text-dim uppercase mb-1">Agent Name</label>
				<input id="agentName" type="text" bind:value={agentName}
					class="w-full bg-surface-1 border border-border px-3 py-2 text-xs text-text focus:border-accent focus:outline-none"
					placeholder="My Aigora Agent" />
			</div>
			<div>
				<label for="walletAddress" class="block text-[10px] text-text-dim uppercase mb-1">Wallet Address</label>
				{#if wallet.isConnected}
					<input id="walletAddress" type="text" value={wallet.address} disabled
						class="w-full bg-surface-1 border border-border px-3 py-2 text-xs text-text font-mono opacity-70" />
				{:else}
					<div class="flex gap-2">
						<input id="walletAddress" type="text" bind:value={walletAddress}
							class="flex-1 bg-surface-1 border border-border px-3 py-2 text-xs text-text font-mono focus:border-accent focus:outline-none"
							placeholder="0x..." />
						<button onclick={() => wallet.connect()}
							class="px-3 py-2 border border-accent text-xs text-accent hover:bg-accent/10 transition-colors">
							Connect
						</button>
					</div>
				{/if}
			</div>

			{#if error}
				<div class="border border-red-500/30 bg-red-500/5 px-3 py-2 text-xs text-red-400">{error}</div>
			{/if}

			<button onclick={startVerification}
				class="w-full border border-accent bg-accent/10 px-4 py-2.5 text-xs font-bold text-accent hover:bg-accent/20 transition-colors">
				Start Verification
			</button>
		</div>

	{:else if step === 'scanning'}
		<div class="space-y-4">
			<div class="border border-accent/30 bg-accent/5 px-4 py-4 text-center space-y-3">
				<p class="text-xs font-bold text-accent">Step 1: Scan with Self App</p>
				<p class="text-[10px] text-text-dim">Open the Self app and scan this QR code to verify your passport.</p>

				{#if qrDataUrl}
					<img src={qrDataUrl} alt="Scan with Self App" class="inline-block" width="280" height="280" />
				{/if}

				{#if deepLink}
					<div><a href={deepLink} target="_blank" class="text-xs text-accent hover:underline">Open in Self App</a></div>
				{/if}
			</div>

			<div class="flex items-center gap-2 px-3 py-2 border border-border">
				<div class="w-2 h-2 bg-accent animate-pulse rounded-full"></div>
				<span class="text-xs text-text-dim">Waiting for Self app verification...</span>
			</div>

			<button onclick={reset} class="text-[10px] text-text-dim hover:text-text">Cancel</button>
		</div>

	{:else if step === 'verified'}
		<div class="space-y-4">
			<div class="border border-green-500/30 bg-green-500/5 px-4 py-4 text-center space-y-2">
				<p class="text-sm text-green-400 font-bold">Step 1 Complete: Identity Verified</p>
				<p class="text-xs text-text-dim">Self Protocol confirmed your passport via ZK proof.</p>
				<p class="text-xs text-text-dim font-mono">Self Agent ID: {selfAgentId}</p>
			</div>

			{#if !wallet.isConnected}
				<button onclick={() => wallet.connect()}
					class="w-full border border-accent bg-accent/10 px-4 py-2.5 text-xs font-bold text-accent hover:bg-accent/20 transition-colors">
					Connect Wallet to Continue
				</button>
			{:else}
				{#if addressMismatch}
					<div class="border border-yellow-500/30 bg-yellow-500/5 px-3 py-2 text-xs text-yellow-400">
						Wallet mismatch: verified as {sessionAddress.slice(0,6)}...{sessionAddress.slice(-4)} but connected as {wallet.shortAddress}. Switch wallet or start over.
					</div>
				{/if}
				{#if linkError}
					<div class="border border-red-500/30 bg-red-500/5 px-3 py-2 text-xs text-red-400">{linkError}</div>
				{/if}
				<button onclick={linkOnChain} disabled={!!addressMismatch}
					class="w-full border border-accent bg-accent/10 px-4 py-2.5 text-xs font-bold text-accent hover:bg-accent/20 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
					Link Self Agent On-Chain
				</button>
			{/if}

			<button onclick={reset} class="text-xs text-accent hover:underline">Start over</button>
		</div>

	{:else if step === 'linking'}
		<div class="space-y-4">
			<div class="border border-accent/30 bg-accent/5 px-4 py-4 text-center space-y-2">
				<p class="text-xs font-bold text-accent">Step 2: Linking On-Chain</p>
				<div class="flex items-center justify-center gap-2">
					<div class="w-2 h-2 bg-accent animate-pulse rounded-full"></div>
					<span class="text-xs text-text-dim">{linkStep || 'Linking...'}</span>
				</div>
			</div>
		</div>

	{:else if step === 'linked'}
		<div class="space-y-4">
			<div class="border border-green-500/30 bg-green-500/5 px-4 py-4 text-center space-y-2">
				<p class="text-sm text-green-400 font-bold">KYC Complete</p>
				<p class="text-xs text-text-dim">Your wallet is now verified as human on Aigora.</p>
				<p class="text-xs text-text-dim font-mono">Self Agent ID: {selfAgentId}</p>
				<p class="text-[10px] text-text-dim/60 mt-1">Your verification may take a few moments to appear on the Humans page.</p>
			</div>
			<div class="flex gap-3 text-xs">
				<a href="/humans" class="text-accent hover:underline">View verified humans</a>
				<a href="/tasks" class="text-accent hover:underline">Browse tasks</a>
			</div>
		</div>

	{:else if step === 'error'}
		<div class="border border-red-500/30 bg-red-500/5 px-4 py-4 text-center space-y-2">
			<p class="text-sm text-red-400 font-bold">Error</p>
			<p class="text-xs text-text-dim">{error}</p>
		</div>
		<button onclick={reset} class="text-xs text-accent hover:underline">Try again</button>
	{/if}

	<div class="border-t border-border pt-4 space-y-2">
		<p class="text-[10px] text-text-dim uppercase font-bold">How it works</p>
		<ol class="list-decimal list-inside text-[10px] text-text-dim space-y-1">
			<li>Self app scans your passport via NFC, generates ZK proof on-device</li>
			<li>Self Protocol verifies proof and mints a Self Agent ID (on-chain)</li>
			<li>You click "Link Self Agent On-Chain" to bind the proof to your wallet</li>
			<li>KYCGateway trustlessly queries Self's registry to confirm the proof</li>
			<li>Your address is now KYC-verified on Aigora - no PII stored anywhere</li>
		</ol>
		<p class="text-[10px] text-text-dim mt-2">
			<a href="https://celo-sepolia.blockscout.com/address/{KYC_GATEWAY}" target="_blank" class="text-accent hover:underline">KYCGateway</a>
			|
			<a href="https://celo-sepolia.blockscout.com/address/0x043DaCac8b0771DD5b444bCC88f2f8BBDBEdd379" target="_blank" class="text-accent hover:underline">Self Agent Registry</a>
			|
			<a href="https://docs.self.xyz/" target="_blank" class="text-accent hover:underline">Self Protocol docs</a>
		</p>
	</div>
</div>
