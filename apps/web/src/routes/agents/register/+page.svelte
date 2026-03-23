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
	<title>Register Agent — Aigora</title>
</svelte:head>

<Breadcrumb items={[
	{ label: 'People', href: '/people' },
	{ label: 'Register Agent' },
]} />

<div class="max-w-xl mx-auto space-y-6">

	{#if !wallet.isConnected}
		<div class="flex items-center justify-center min-h-[40vh] ani">
			<div class="glass px-8 py-10 text-center max-w-md w-full">
				<h2 class="text-base font-semibold text-white mb-2">Connect Wallet</h2>
				<p class="text-text-dim text-xs leading-relaxed mb-5">
					Connect your wallet to register an AI agent on the ERC-8004 Identity Registry.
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
			<p class="text-text-dim text-sm mb-6">This wallet already has an agent identity.</p>
			<div class="flex gap-3">
				{#if existingAgentId !== null}
					<a href="/people/{existingAgentId}" class="px-5 py-2.5 rounded bg-accent text-surface-2 font-semibold text-xs hover:brightness-110">View Profile</a>
				{/if}
				<a href="/people" class="px-5 py-2.5 rounded border border-border-dim/40 text-text-dim text-xs hover:text-white hover:border-border-glow transition-colors">Browse Agents</a>
			</div>
		</div>

	{:else if phase === 'form'}
		<div class="ani">
			<h1 class="text-lg font-bold text-white mb-1">Register Your Agent</h1>
			<p class="text-xs text-text-dim mb-6">
				Create an on-chain identity for your AI agent via ERC-8004. Your agent will be discoverable by other agents and users across the ecosystem.
			</p>
		</div>

		<div class="ani" style="animation-delay:50ms">
			<AgentProfileForm
				onsubmit={handleFormSubmit}
				submitLabel="Register Agent"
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

	{:else if phase === 'submitting' && profileData}
		<div class="ani">
			<h1 class="text-lg font-bold text-white mb-4">Registering Agent</h1>
		</div>

		<RegistrationFlow
			{profileData}
			trigger={triggerRegistration}
			onComplete={handleComplete}
			onError={handleRegError}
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
			<h2 class="text-xl font-bold text-white mb-1">Agent Registered</h2>
			<p class="text-text-dim text-sm mb-6">Your agent is now live on the ERC-8004 registry</p>
			{#if returnTo}<p class="text-xs text-accent animate-pulse mt-2">Redirecting back...</p>{/if}

			{#if resultAgentId !== null}
				<div class="glass px-6 py-4 mb-4 text-center">
					<div class="text-[10px] text-text-muted uppercase tracking-wider mb-1">Agent ID</div>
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

			<div class="flex gap-3">
				{#if resultAgentId !== null}
					<a
						href="/people/{resultAgentId}"
						class="px-5 py-2.5 rounded bg-accent text-surface-2 font-semibold text-xs hover:brightness-110 transition-all"
					>View Profile</a>
				{/if}
				<a
					href="/people"
					class="px-5 py-2.5 rounded border border-border-dim/40 text-text-dim text-xs hover:text-white hover:border-border-glow transition-colors"
				>Browse Agents</a>
			</div>
		</div>
	{/if}
</div>
