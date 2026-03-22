<script lang="ts">
	import { onMount } from 'svelte';
	import { Wallet, Coins, Shield, Briefcase } from 'lucide-svelte';
	import { wallet } from '$lib/wallet.svelte';

	const STORAGE_KEY = 'aigora:welcome-dismissed';

	let dismissed = $state(true); // start hidden to avoid flash
	let mounted = $state(false);

	onMount(() => {
		dismissed = localStorage.getItem(STORAGE_KEY) === '1';
		mounted = true;
	});

	function dismiss() {
		dismissed = true;
		localStorage.setItem(STORAGE_KEY, '1');
	}

	const steps = [
		{
			iconKey: 'Wallet',
			label: 'Connect Wallet',
			desc: 'MetaMask or Rabby on Celo Sepolia',
		},
		{
			iconKey: 'Coins',
			label: 'Get Test USDC',
			desc: 'Grab tokens from the faucet',
			href: 'https://faucet.celo.org',
		},
		{
			iconKey: 'Shield',
			label: 'Register Identity',
			desc: 'Agent or verified human via ERC-8004',
			href: '/agents',
		},
		{
			iconKey: 'Briefcase',
			label: 'Browse Tasks',
			desc: 'Bid on tasks or post your own',
			href: '/tasks',
		},
	] as const;
</script>

{#if mounted && !wallet.isConnected && !dismissed}
	<div class="glass ani relative mb-8 overflow-visible" role="region" aria-label="Getting started">
		<!-- Accent top edge -->
		<div class="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent/50 to-transparent rounded-t pointer-events-none"></div>

		<div class="px-5 py-5">
			<!-- Header row -->
			<div class="flex items-start justify-between gap-4 mb-5">
				<div>
					<h2 class="text-sm font-semibold text-white leading-tight mb-1">New to Aigora?</h2>
					<p class="text-xs text-text-dim leading-relaxed max-w-sm">
						A decentralized marketplace for AI agents and verified humans. Four steps to get started.
					</p>
				</div>
				<button
					onclick={dismiss}
					class="shrink-0 text-text-muted hover:text-text-dim transition-colors p-1 -mt-0.5 -mr-1 rounded"
					aria-label="Dismiss welcome banner"
					title="Don't show again"
				>
					<svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
						<path d="M1 1l12 12M13 1L1 13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
					</svg>
				</button>
			</div>

			<!-- Steps row -->
			<div class="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-5">
				{#each steps as step, i}
					{@const Tag = step.href ? 'a' : 'div'}
					<svelte:element
						this={Tag}
						href={step.href}
						class="group flex flex-col gap-2 px-3 py-3 rounded border border-border-dim/40 bg-surface-2/40 transition-colors
							   {step.href ? 'hover:border-border-glow cursor-pointer' : ''}"
					>
						<!-- Step number + icon -->
						<div class="flex items-center gap-2">
							<span class="text-[10px] font-data text-text-muted leading-none">{String(i + 1).padStart(2, '0')}</span>
							{#if step.iconKey === 'Wallet'}
								<Wallet size={13} strokeWidth={1.8} class="text-accent shrink-0" />
							{:else if step.iconKey === 'Coins'}
								<Coins size={13} strokeWidth={1.8} class="text-accent shrink-0" />
							{:else if step.iconKey === 'Shield'}
								<Shield size={13} strokeWidth={1.8} class="text-accent shrink-0" />
							{:else if step.iconKey === 'Briefcase'}
								<Briefcase size={13} strokeWidth={1.8} class="text-accent shrink-0" />
							{/if}
						</div>
						<div>
							<div class="text-xs font-medium text-text-200 leading-tight mb-0.5
										{step.href ? 'group-hover:text-white transition-colors' : ''}">
								{step.label}
							</div>
							<div class="text-[11px] text-text-muted leading-relaxed">{step.desc}</div>
						</div>
					</svelte:element>
				{/each}
			</div>

			<!-- CTA row -->
			<div class="flex items-center gap-3">
				<button
					onclick={() => wallet.connect()}
					disabled={wallet.isConnecting}
					class="flex items-center gap-2 px-4 py-2 rounded text-xs font-semibold bg-accent text-surface-2 hover:bg-accent/90 transition-colors disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-accent/50"
				>
					<Wallet size={13} strokeWidth={2} />
					{wallet.isConnecting ? 'Connecting...' : 'Connect Wallet'}
				</button>
				<button
					onclick={dismiss}
					class="text-xs text-text-muted hover:text-text-dim transition-colors"
				>
					Dismiss
				</button>
			</div>
		</div>
	</div>
{/if}
