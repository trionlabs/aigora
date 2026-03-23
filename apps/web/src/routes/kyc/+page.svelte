<script lang="ts">
	import QRCode from 'qrcode';
	import { SelfAppBuilder, getUniversalLink } from '@selfxyz/qrcode';
	import { onDestroy, untrack } from 'svelte';
	import { wallet } from '$lib/wallet.svelte';
	import { CONTRACTS, KYC_GATEWAY_V2, SELF_CONFIG, EXPLORER_URL, KYC_POLL_INTERVAL_MS, KYC_POLL_TIMEOUT_MS } from '$lib/network';
	import { KYC_GATEWAY_V2_ABI, TASK_REGISTRY_ABI } from '$lib/constants';
	import { zeroAddress, type Hex } from 'viem';

	const IS_V2_DEPLOYED = KYC_GATEWAY_V2 !== zeroAddress;

	type Step = 'connect' | 'check' | 'register' | 'waiting' | 'complete' | 'error';

	let step = $state<Step>('connect');
	let error = $state('');
	let qrDataUrl = $state<string | null>(null);
	let deepLink = $state<string | null>(null);
	let kycLevel = $state(0);
	let pollInterval: ReturnType<typeof setInterval> | null = null;
	let destroyed = false;

	$effect(() => {
		if (wallet.isConnected && wallet.address) {
			if (untrack(() => step) === 'connect') {
				step = 'check';
				runPrerequisiteCheck();
			}
		}
	});

	onDestroy(() => { destroyed = true; stopPolling(); });

	// ── check ──

	async function runPrerequisiteCheck() {
		if (!wallet.publicClient || !wallet.address) return;
		error = '';

		try {
			let agentId = 0n;
			try {
				agentId = await wallet.publicClient.readContract({
					address: CONTRACTS.taskRegistry,
					abi: TASK_REGISTRY_ABI,
					functionName: 'getAgentId',
					args: [wallet.address as Hex],
				}) as bigint;
			} catch { /* reverts if not registered */ }

			if (!agentId || agentId === 0n) {
				step = 'register';
				return;
			}

			if (IS_V2_DEPLOYED) {
				try {
					const level = await wallet.publicClient.readContract({
						address: KYC_GATEWAY_V2,
						abi: KYC_GATEWAY_V2_ABI,
						functionName: 'getKYCLevel',
						args: [wallet.address as Hex],
					});
					const lvl = Number(level);
					if (lvl >= SELF_CONFIG.kycRequiredLevel) {
						kycLevel = lvl;
						step = 'complete';
						return;
					}
				} catch { /* proceed to verify */ }
			}

			await startSelfVerification();
		} catch (e: any) {
			error = e.message || 'Failed to check prerequisites';
			step = 'error';
		}
	}

	// ── verify + waiting ──

	async function startSelfVerification() {
		if (!wallet.address) return;

		try {
			const selfApp = new SelfAppBuilder({
				appName: 'Aigora',
				scope: SELF_CONFIG.scopeSeed,
				endpoint: KYC_GATEWAY_V2.toLowerCase(),
				endpointType: SELF_CONFIG.endpointType,
				userId: wallet.address.toLowerCase(),
				userIdType: 'hex',
				disclosures: { minimumAge: 18, ofac: true },
			}).build();

			deepLink = getUniversalLink(selfApp);
			qrDataUrl = await QRCode.toDataURL(deepLink, { width: 280, margin: 2 });

			if (destroyed) return;
			step = 'waiting';
			startChainPolling();
		} catch (e: any) {
			error = e.message || 'Failed to build verification session';
			step = 'error';
		}
	}

	// ── polling ──

	function startChainPolling() {
		if (pollInterval) clearInterval(pollInterval);
		let elapsed = 0;
		let polling = false;
		pollInterval = setInterval(async () => {
			if (polling || !wallet.publicClient || !wallet.address) return;
			polling = true;
			elapsed += KYC_POLL_INTERVAL_MS;

			try {
				const level = Number(await wallet.publicClient.readContract({
					address: KYC_GATEWAY_V2,
					abi: KYC_GATEWAY_V2_ABI,
					functionName: 'getKYCLevel',
					args: [wallet.address as Hex],
				}));

				if (level >= SELF_CONFIG.kycRequiredLevel) {
					kycLevel = level;
					step = 'complete';
					stopPolling();
					return; // prevent timeout check from overwriting success
				}
			} catch { /* retry next interval */ }
			finally { polling = false; }

			if (elapsed >= KYC_POLL_TIMEOUT_MS) {
				error = 'On-chain verification is taking longer than expected. The Self relayer may be delayed — try refreshing in a few minutes.';
				step = 'error';
				stopPolling();
			}
		}, KYC_POLL_INTERVAL_MS);
	}

	function stopPolling() {
		if (pollInterval) { clearInterval(pollInterval); pollInterval = null; }
	}

	function reset() {
		stopPolling();
		step = wallet.isConnected ? 'check' : 'connect';
		error = '';
		qrDataUrl = null;
		deepLink = null;
		kycLevel = 0;
		if (wallet.isConnected) runPrerequisiteCheck();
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
			KYCGatewayV2 is not yet deployed. Verification unavailable.
		</div>
	{/if}

	<!-- Step: connect -->
	{#if step === 'connect'}
		<div class="space-y-4">
			<div class="border border-accent/30 bg-accent/5 px-4 py-6 text-center space-y-3">
				<p class="text-xs font-bold text-accent">Connect Your Wallet</p>
				<p class="text-[10px] text-text-dim">Connect your wallet to check verification status and begin the process.</p>
				<button onclick={() => wallet.connect()}
					class="px-5 py-2.5 border border-accent bg-accent/10 text-xs font-bold text-accent hover:bg-accent/20 transition-colors">
					Connect Wallet
				</button>
			</div>
		</div>

	<!-- Step: check -->
	{:else if step === 'check'}
		<div class="space-y-4">
			<div class="border border-accent/30 bg-accent/5 px-4 py-4 text-center space-y-2">
				<div class="flex items-center justify-center gap-2">
					<div class="w-2 h-2 bg-accent animate-pulse rounded-full"></div>
					<span class="text-xs text-text-dim">Checking registration and KYC status...</span>
				</div>
			</div>
		</div>

	<!-- Step: register -->
	{:else if step === 'register'}
		<div class="space-y-4">
			<div class="border border-yellow-500/30 bg-yellow-500/5 px-4 py-4 text-center space-y-3">
				<p class="text-sm text-yellow-400 font-bold">Agent Registration Required</p>
				<p class="text-xs text-text-dim">You need an Aigora identity (ERC-8004) before you can verify as human. Register first, then return here.</p>
			</div>
			<a href="/agents/register?returnTo=/kyc"
				class="block w-full border border-accent bg-accent/10 px-4 py-2.5 text-xs font-bold text-accent hover:bg-accent/20 transition-colors text-center">
				Register as Agent
			</a>
			<p class="text-[10px] text-text-dim text-center">You'll be redirected back here after registration.</p>
		</div>

	<!-- Step: waiting (QR shown, polling on-chain) -->
	{:else if step === 'waiting'}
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

	<!-- Step: complete -->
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

	<!-- Step: error -->
	{:else if step === 'error'}
		<div class="space-y-3">
			<div class="border border-red-500/30 bg-red-500/5 px-4 py-4 text-center space-y-2">
				<p class="text-sm text-red-400 font-bold">Error</p>
				<p class="text-xs text-text-dim">{error}</p>
			</div>
			<button onclick={reset} class="text-xs text-accent hover:underline">Try again</button>
		</div>
	{/if}

	<div class="border-t border-border pt-4 space-y-2">
		<p class="text-[10px] text-text-dim uppercase font-bold">How it works</p>
		<ol class="list-decimal list-inside text-[10px] text-text-dim space-y-1">
			<li>Register an Aigora identity (ERC-8004) if you haven't already</li>
			<li>Self app scans your passport via NFC, generates ZK proof on-device</li>
			<li>Self Protocol's relayer submits the proof to KYCGatewayV2 on-chain</li>
			<li>KYCGatewayV2 verifies age (18+), OFAC compliance, and stores your level</li>
			<li>Your address is KYC-verified on Aigora — no PII stored anywhere</li>
		</ol>
		<p class="text-[10px] text-text-dim mt-2">
			{#if IS_V2_DEPLOYED}
				<a href="{EXPLORER_URL}/address/{KYC_GATEWAY_V2}" target="_blank" class="text-accent hover:underline">KYCGatewayV2</a> |
			{/if}
			<a href="https://docs.self.xyz/" target="_blank" class="text-accent hover:underline">Self Protocol docs</a>
		</p>
	</div>
</div>
