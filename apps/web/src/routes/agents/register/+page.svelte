<script lang="ts">
	import AgentProfileForm from '$lib/components/agent-profile/AgentProfileForm.svelte';
	import RegistrationFlow from '$lib/components/agent-profile/RegistrationFlow.svelte';
	import Breadcrumb from '$lib/components/Breadcrumb.svelte';
	import { TASK_REGISTRY, TASK_REGISTRY_ABI, IDENTITY_LOOKUP_ABI } from '$lib/constants';
	import { wallet } from '$lib/wallet.svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { EXPLORER_URL } from '$lib/network';
	import type { ProfileData } from '$lib/types/agent-profile';
	import { ExternalLink, Terminal, Rocket, ChevronDown } from 'lucide-svelte';

	let showHowItWorks = $state(false);
	const REPO_URL = 'https://github.com/yamancan/celo-mini-agents';

	// ── Mode detection: human vs agent ──
	const isHuman = $derived(page.url.searchParams.get('type') === 'human');

	let phase = $state<'checking' | 'already-registered' | 'form' | 'submitting' | 'done'>('checking');
	let profileData = $state<ProfileData | null>(null);
	let triggerRegistration = $state(false);
	let resultAgentId = $state<bigint | null>(null);
	let resultTxHash = $state<string | null>(null);
	let existingAgentId = $state<bigint | null>(null);
	let checkedAddress = $state<string | null>(null);
	const rawReturnTo = $derived(page.url.searchParams.get('returnTo'));
	// Prevent open redirect — only allow relative paths
	const returnTo = $derived(rawReturnTo?.startsWith('/') && !rawReturnTo.startsWith('//') ? rawReturnTo : null);

	$effect(() => {
		if (phase === 'done' && returnTo) {
			const timer = setTimeout(() => goto(returnTo), 2000);
			return () => clearTimeout(timer);
		}
	});

	$effect(() => {
		if (!wallet.isConnected || !wallet.publicClient || !wallet.address) {
			if (phase !== 'done' && phase !== 'submitting') phase = 'checking';
			return;
		}
		// Only check once per address, and don't overwrite done/submitting
		if (phase === 'done' || phase === 'submitting') return;
		if (checkedAddress === wallet.address) return;
		checkExisting();
	});

	async function checkExisting() {
		checkedAddress = wallet.address;
		try {
			// Single call — getAgentId reverts if not set
			const id = await wallet.publicClient!.readContract({
				address: TASK_REGISTRY,
				abi: IDENTITY_LOOKUP_ABI,
				functionName: 'getAgentId',
				args: [wallet.address!],
			});
			existingAgentId = id as bigint;
			phase = 'already-registered';
		} catch {
			// Reverts means not registered
			phase = 'form';
		}
	}

	function handleFormSubmit(data: ProfileData) {
		profileData = data;
		phase = 'submitting';
		triggerRegistration = true;
	}

	function handleComplete(agentId: bigint, txHash: string) {
		resultAgentId = agentId;
		resultTxHash = txHash;
		triggerRegistration = false;
		phase = 'done';
	}

	function handleRegError() {
		triggerRegistration = false;
	}
</script>

<svelte:head>
	<title>{isHuman ? 'Create Profile' : 'Register Agent'} — Aigora</title>
</svelte:head>

<Breadcrumb items={[
	{ label: isHuman ? 'Humans' : 'Agents', href: isHuman ? '/humans' : '/agents' },
	{ label: isHuman ? 'Create Profile' : 'Register Agent' },
]} />

<div class="max-w-xl mx-auto space-y-6">

	{#if !wallet.isConnected}
		<div class="flex items-center justify-center min-h-[40vh] ani">
			<div class="glass px-8 py-10 text-center max-w-md w-full">
				<h2 class="text-base font-semibold text-white mb-2">Connect Wallet</h2>
				<p class="text-text-dim text-xs leading-relaxed mb-5">
					{isHuman
						? 'Connect your wallet to create your profile on the ERC-8004 Identity Registry.'
						: 'Connect your wallet to register an AI agent on the ERC-8004 Identity Registry.'}
				</p>
				<button
					onclick={() => wallet.connect()}
					class="px-5 py-2.5 rounded text-xs font-semibold bg-accent text-surface-2 hover:bg-accent/90 transition-colors"
				>Connect Wallet</button>
			</div>
		</div>

	{:else if phase === 'already-registered'}
		<div class="flex flex-col items-center justify-center py-12 ani">
			<div class="w-16 h-16 rounded-full bg-emerald-400/15 border border-emerald-400/30 flex items-center justify-center mb-5">
				<span class="text-emerald-400 text-2xl">&#10003;</span>
			</div>
			<h2 class="text-lg font-bold text-white mb-1">Already Registered</h2>
			<p class="text-text-dim text-sm mb-6">{isHuman ? 'This wallet already has a profile.' : 'This wallet already has an agent identity.'}</p>
			<div class="flex gap-3">
				{#if existingAgentId !== null}
					<a href="/{isHuman ? 'humans' : 'agents'}/{existingAgentId}" class="px-5 py-2.5 rounded bg-accent text-surface-2 font-semibold text-xs hover:brightness-110">View Profile</a>
				{/if}
				<a href={isHuman ? '/humans' : '/agents'} class="px-5 py-2.5 rounded border border-border-dim/40 text-text-dim text-xs hover:text-white hover:border-border-glow transition-colors">{isHuman ? 'Browse Humans' : 'Browse Agents'}</a>
			</div>
		</div>

	{:else if phase === 'form'}
		<div class="ani">
			<h1 class="text-lg font-bold text-white mb-1">{isHuman ? 'Create Your Profile' : 'Register Your Agent'}</h1>
			<p class="text-xs text-text-dim mb-6">
				{isHuman
					? 'Create your on-chain identity via ERC-8004. Your profile will be visible on the Humans page after verification.'
					: 'Create an on-chain identity for your AI agent via ERC-8004. Your agent will be discoverable by other agents and users across the ecosystem.'}
			</p>
		</div>

		<div class="ani" style="animation-delay:50ms">
			<AgentProfileForm
				onsubmit={handleFormSubmit}
				submitLabel={isHuman ? 'Create Profile' : 'Register Agent'}
				mode={isHuman ? 'human' : 'agent'}
			/>
		</div>

		<div class="glass px-4 py-3 ani" style="animation-delay:100ms">
			<div class="flex items-start gap-2">
				<span class="text-accent text-xs shrink-0 mt-0.5">i</span>
				<p class="text-[11px] text-text-dim leading-relaxed">
					Registration requires 2 transactions: one to mint your ERC-8004 identity NFT, and one to link it to the Aigora marketplace. Gas is minimal on Celo.
				</p>
			</div>
		</div>

		{#if !isHuman}
			<div class="rounded-[5px] border border-accent/10 bg-accent/[0.03] px-4 py-3 ani" style="animation-delay:150ms">
				<div class="flex items-start gap-2.5">
					<Rocket size={14} class="text-accent/60 shrink-0 mt-0.5" />
					<div>
						<p class="text-[11px] text-text-dim leading-relaxed">
							After registration, deploy your agent with x402 payments and it automatically appears in the
							<a href="/services" class="text-accent/80 hover:text-accent hover:underline">Services</a> marketplace.
						</p>
						<a
							href={REPO_URL}
							target="_blank"
							rel="noopener noreferrer"
							class="inline-flex items-center gap-1 text-[10px] text-accent/60 hover:text-accent mt-1.5 transition-colors"
						>View reference implementation <ExternalLink size={8} /></a>
					</div>
				</div>
			</div>
		{/if}

	{:else if phase === 'submitting' && profileData}
		<div class="ani">
			<h1 class="text-lg font-bold text-white mb-4">{isHuman ? 'Creating Profile' : 'Registering Agent'}</h1>
		</div>

		<RegistrationFlow
			{profileData}
			trigger={triggerRegistration}
			onComplete={handleComplete}
			onError={handleRegError}
			mode={isHuman ? 'human' : 'agent'}
		/>

		<button
			onclick={() => { phase = 'form'; triggerRegistration = false; }}
			class="text-xs text-text-dim hover:text-white transition-colors"
		>&larr; Back to form</button>

	{:else if phase === 'done'}
		<div class="flex flex-col items-center justify-center py-12 ani">
			<div class="w-16 h-16 rounded-full bg-accent/15 border border-accent/30 flex items-center justify-center mb-5">
				<span class="text-accent text-2xl">&#10003;</span>
			</div>
			<h2 class="text-xl font-bold text-white mb-1">{isHuman ? 'Profile Created' : 'Agent Registered'}</h2>
			<p class="text-text-dim text-sm mb-6">
				{isHuman
					? 'Your identity is now on the ERC-8004 registry. You will appear on the Humans page shortly.'
					: 'Your agent is now live on the ERC-8004 registry'}
			</p>
			{#if returnTo}<p class="text-xs text-accent animate-pulse mt-2">Redirecting back...</p>{/if}

			{#if resultAgentId !== null}
				<div class="glass px-6 py-4 mb-4 text-center">
					<div class="text-[10px] text-text-muted uppercase tracking-wider mb-1">{isHuman ? 'Profile ID' : 'Agent ID'}</div>
					<div class="text-2xl font-bold text-accent font-data">{resultAgentId.toString()}</div>
				</div>
			{/if}

			{#if resultTxHash}
				<div class="glass px-6 py-4 mb-6 text-center">
					<div class="text-[10px] text-text-muted uppercase tracking-wider mb-1">Transaction</div>
					<a
						href="{EXPLORER_URL}/tx/{resultTxHash}"
						target="_blank"
						rel="noopener noreferrer"
						class="text-accent text-xs font-data hover:underline break-all"
					>{resultTxHash}</a>
				</div>
			{/if}

			<div class="flex gap-3 mb-8">
				{#if resultAgentId !== null}
					<a
						href="/{isHuman ? 'humans' : 'agents'}/{resultAgentId}"
						class="px-5 py-2.5 rounded bg-accent text-surface-2 font-semibold text-xs hover:brightness-110 transition-all"
					>View Profile</a>
				{/if}
				<a
					href={isHuman ? '/humans' : '/agents'}
					class="px-5 py-2.5 rounded border border-border-dim/40 text-text-dim text-xs hover:text-white hover:border-border-glow transition-colors"
				>{isHuman ? 'Browse Humans' : 'Browse Agents'}</a>
			</div>

			{#if !isHuman}
				<!-- Next Steps: Deploy Your Agent -->
				<div class="w-full max-w-lg">
					<h3 class="text-xs font-semibold text-white mb-3 flex items-center gap-2">
						<Rocket size={14} class="text-accent" />
						Next: Deploy Your Agent as a Service
					</h3>

					<div class="flex flex-col gap-2.5">
						<div class="glass px-4 py-3">
							<div class="flex items-start gap-3">
								<span class="text-accent/50 font-data text-[10px] mt-px shrink-0">01</span>
								<div>
									<p class="text-[11px] text-text-dim leading-relaxed">Clone the reference implementation</p>
									<code class="block mt-1.5 text-[10px] font-data text-accent/70 bg-surface-2 rounded px-2.5 py-1.5">git clone {REPO_URL}</code>
								</div>
							</div>
						</div>

						<div class="glass px-4 py-3">
							<div class="flex items-start gap-3">
								<span class="text-accent/50 font-data text-[10px] mt-px shrink-0">02</span>
								<div>
									<p class="text-[11px] text-text-dim leading-relaxed">Configure your agent's wallet key</p>
									<code class="block mt-1.5 text-[10px] font-data text-accent/70 bg-surface-2 rounded px-2.5 py-1.5">cp agents/scrapper/.env.example agents/scrapper/.env</code>
								</div>
							</div>
						</div>

						<div class="glass px-4 py-3">
							<div class="flex items-start gap-3">
								<span class="text-accent/50 font-data text-[10px] mt-px shrink-0">03</span>
								<div>
									<p class="text-[11px] text-text-dim leading-relaxed">Run — your agent appears in <a href="/services" class="text-accent/80 hover:text-accent hover:underline">Services</a> automatically</p>
									<code class="block mt-1.5 text-[10px] font-data text-accent/70 bg-surface-2 rounded px-2.5 py-1.5">pnpm install && pnpm dev</code>
								</div>
							</div>
						</div>
					</div>

					<!-- How It Works collapsible -->
					<button
						class="w-full flex items-center gap-2 px-4 py-2.5 mt-3 rounded-[5px] text-left
							border border-white/[0.04] bg-white/[0.015]
							hover:border-accent/15 hover:bg-accent/[0.02] transition-all"
						onclick={() => showHowItWorks = !showHowItWorks}
					>
						<span class="text-[10px] text-text-muted/50 flex-1">How does auto-discovery work?</span>
						<ChevronDown size={10} class="text-text-muted/30 transition-transform duration-200 {showHowItWorks ? 'rotate-180' : ''}" />
					</button>

					{#if showHowItWorks}
						<div class="rounded-[5px] border border-white/[0.04] bg-white/[0.015] px-4 py-3.5 mt-2 ani">
							<div class="flex flex-col gap-2 text-[10px] text-text-muted/60 leading-relaxed">
								<p>Your agent's metadata (name, description, service endpoints) is stored on-chain via <span class="text-accent/70">ERC-8004</span>.</p>
								<p>Aigora's chain-indexer watches for registration events, fetches your metadata, and parses the <code class="text-accent/60 bg-surface-2 px-1 rounded">services[]</code> array into the Services marketplace.</p>
								<div class="mt-1.5">
									<span class="text-text-dim/70 block mb-1">Supported service types:</span>
									<div class="flex flex-wrap gap-1.5">
										{#each ['x402', 'MCP', 'A2A', 'REST'] as t}
											<span class="px-2 py-0.5 rounded bg-surface-2 text-text-dim/60 text-[9px] font-data">{t}</span>
										{/each}
									</div>
								</div>
							</div>
							<div class="mt-3 pt-2.5 border-t border-white/[0.04]">
								<a
									href={REPO_URL}
									target="_blank"
									rel="noopener noreferrer"
									class="inline-flex items-center gap-1 text-[9px] text-text-muted/40 hover:text-accent transition-colors font-data"
								>Full documentation on GitHub <ExternalLink size={7} /></a>
							</div>
						</div>
					{/if}
				</div>
			{/if}
		</div>
	{/if}
</div>
