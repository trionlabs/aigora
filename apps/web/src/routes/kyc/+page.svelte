<script lang="ts">
	import QRCode from 'qrcode';
	import { SelfAppBuilder, getUniversalLink } from '@selfxyz/qrcode';
	import { onDestroy } from 'svelte';
	import { wallet } from '$lib/wallet.svelte';
	import { KYC_GATEWAY_V2 } from '$lib/addresses';
	import { KYC_GATEWAY_V2_ABI } from '$lib/constants';

	const IS_V2_DEPLOYED = KYC_GATEWAY_V2 !== '0x0000000000000000000000000000000000000000';
	// Celo Sepolia = testnet (staging_celo), Celo Mainnet = celo
	const IS_MAINNET = false; // TODO: derive from env or chain detection

	let walletAddress = $state('');
	let step = $state<'start' | 'scanning' | 'processing' | 'complete' | 'error'>('start');
	let error = $state('');
	let qrDataUrl = $state<string | null>(null);
	let deepLink = $state<string | null>(null);
	let kycLevel = $state(0);
	let pollInterval: ReturnType<typeof setInterval> | null = null;

	$effect(() => {
		if (wallet.address && !walletAddress) {
			walletAddress = wallet.address;
		}
	});

	onDestroy(() => stopPolling());

	async function startVerification() {
		const addr = wallet.address || walletAddress;
		if (!addr?.startsWith('0x')) {
			error = 'Connect your wallet or enter a wallet address';
			return;
		}
		if (!IS_V2_DEPLOYED) {
			error = 'KYCGatewayV2 is not yet deployed.';
			return;
		}
		walletAddress = addr;
		error = '';
		step = 'scanning';

		try {
			// SelfAppBuilder takes the raw scope seed (max 31 chars), NOT the computed
			// Poseidon hash. The SDK computes the hash internally from seed + endpoint.
			// Must match the scopeSeed used in KYCGatewayV2 constructor ("aigora-kyc").
			const SCOPE_SEED = 'aigora-kyc';

			// Build Self app config targeting KYCGatewayV2 contract
			const selfApp = new SelfAppBuilder({
				appName: 'Aigora',
				scope: SCOPE_SEED,
				endpoint: KYC_GATEWAY_V2.toLowerCase(),
				endpointType: IS_MAINNET ? 'celo' : 'staging_celo',
				userId: walletAddress.toLowerCase(),
				userIdType: 'hex',
				disclosures: { minimumAge: 18 },
			}).build();

			// Generate deep link + QR code
			deepLink = getUniversalLink(selfApp);
			qrDataUrl = await QRCode.toDataURL(deepLink, { width: 280, margin: 2 });

			// Start polling on-chain for verification
			startChainPolling();
		} catch (e: any) {
			error = e.message || 'Failed to build verification session';
			step = 'error';
		}
	}

	// Poll on-chain for KYC verification (Self relayer submits proof to contract)
	function startChainPolling() {
		if (pollInterval) clearInterval(pollInterval);
		let elapsed = 0;
		pollInterval = setInterval(async () => {
			elapsed += 5;
			try {
				const res = await fetch(`/api/kyc/check?address=${walletAddress}`);
				const data = await res.json();
				if (data.verified && (data.kycLevel ?? 0) >= 1) {
					kycLevel = data.kycLevel;
					step = 'complete';
					stopPolling();
				}
			} catch { /* retry */ }

			if (elapsed >= 300) {
				error = 'On-chain verification is taking longer than expected. The Self relayer may be delayed — try refreshing in a few minutes.';
				step = 'error';
				stopPolling();
			}
		}, 5000);
	}

	function stopPolling() {
		if (pollInterval) { clearInterval(pollInterval); pollInterval = null; }
	}

	function reset() {
		stopPolling();
		step = 'start';
		error = '';
		qrDataUrl = null;
		deepLink = null;
		kycLevel = 0;
		walletAddress = '';
	}

	function levelLabel(level: number): string {
		if (level >= 3) return 'Enhanced (18+, OFAC Clean, Nationality)';
		if (level >= 2) return 'Standard (18+, OFAC Clean)';
		if (level >= 1) return 'Basic (Verified Human)';
		return 'None';
	}
</script>

<div class="space-y-6 max-w-lg">
	<div class="flex items-baseline justify-between border-b border-border pb-3">
		<h1 class="text-lg font-bold text-accent">Identity Verification</h1>
		<span class="text-[10px] text-text-dim">Self Protocol ZK verification</span>
	</div>

	<p class="text-xs text-text-dim leading-relaxed">
		Verify your identity with a zero-knowledge passport proof. Your passport data never leaves your phone.
		Verification is submitted on-chain automatically — no manual transaction required.
	</p>

	{#if !IS_V2_DEPLOYED}
		<div class="border border-yellow-500/30 bg-yellow-500/5 px-4 py-3 text-xs text-yellow-400">
			KYCGatewayV2 is not yet deployed. Verification unavailable until deployment.
		</div>
	{/if}

	{#if step === 'start'}
		<div class="space-y-4">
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

			<button onclick={startVerification} disabled={!IS_V2_DEPLOYED}
				class="w-full border border-accent bg-accent/10 px-4 py-2.5 text-xs font-bold text-accent hover:bg-accent/20 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
				Start Verification
			</button>
		</div>

	{:else if step === 'scanning'}
		<div class="space-y-4">
			<div class="border border-accent/30 bg-accent/5 px-4 py-4 text-center space-y-3">
				<p class="text-xs font-bold text-accent">Scan with Self App</p>
				<p class="text-[10px] text-text-dim">Open the Self app and scan this QR code to verify your passport via NFC.</p>

				{#if qrDataUrl}
					<img src={qrDataUrl} alt="Scan with Self App" class="inline-block" width="280" height="280" />
				{/if}

				{#if deepLink}
					<div><a href={deepLink} target="_blank" class="text-xs text-accent hover:underline">Open in Self App</a></div>
				{/if}
			</div>

			<div class="flex items-center gap-2 px-3 py-2 border border-border">
				<div class="w-2 h-2 bg-accent animate-pulse rounded-full"></div>
				<span class="text-xs text-text-dim">Waiting for on-chain verification...</span>
			</div>

			<button onclick={reset} class="text-[10px] text-text-dim hover:text-text">Cancel</button>
		</div>

	{:else if step === 'processing'}
		<div class="space-y-4">
			<div class="border border-accent/30 bg-accent/5 px-4 py-4 text-center space-y-2">
				<p class="text-xs font-bold text-accent">On-Chain Verification</p>
				<p class="text-[10px] text-text-dim">Self Protocol is submitting your ZK proof on-chain. This is automatic.</p>
				<div class="flex items-center justify-center gap-2 mt-2">
					<div class="w-2 h-2 bg-accent animate-pulse rounded-full"></div>
					<span class="text-xs text-text-dim">Waiting for confirmation...</span>
				</div>
			</div>
		</div>

	{:else if step === 'complete'}
		<div class="space-y-4">
			<div class="border border-green-500/30 bg-green-500/5 px-4 py-4 text-center space-y-2">
				<p class="text-sm text-green-400 font-bold">KYC Complete</p>
				<p class="text-xs text-text-dim">Your wallet is now verified as human on Aigora.</p>
				<p class="text-xs text-text-dim font-mono">KYC Level: {levelLabel(kycLevel)}</p>
				<p class="text-[10px] text-text-dim/60 mt-1">May take a few moments to appear on the Humans page.</p>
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
			<li>Self Protocol's relayer submits the proof to KYCGatewayV2 on-chain</li>
			<li>KYCGatewayV2 verifies age (18+), OFAC compliance, and stores your verification level</li>
			<li>Your address is KYC-verified on Aigora — no PII stored anywhere</li>
		</ol>
		<p class="text-[10px] text-text-dim mt-2">
			{#if IS_V2_DEPLOYED}
				<a href="https://celo-sepolia.blockscout.com/address/{KYC_GATEWAY_V2}" target="_blank" class="text-accent hover:underline">KYCGatewayV2</a> |
			{/if}
			<a href="https://docs.self.xyz/" target="_blank" class="text-accent hover:underline">Self Protocol docs</a>
		</p>
	</div>
</div>
