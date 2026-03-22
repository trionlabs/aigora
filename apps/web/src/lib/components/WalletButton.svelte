<script lang="ts">
	import { wallet } from '$lib/wallet.svelte';

	let errorVisible = $state(false);
	let dismissTimer: ReturnType<typeof setTimeout> | null = null;
	let lastError = $state<string | null>(null);

	// Show error banner when wallet.error changes to a non-null value
	$effect(() => {
		if (wallet.error && wallet.error !== lastError) {
			errorVisible = true;
			lastError = wallet.error;
			if (dismissTimer) clearTimeout(dismissTimer);
			// Auto-dismiss is not set — user must dismiss manually.
			// But enforce minimum 5s visibility by tracking show time.
			dismissTimer = setTimeout(() => {
				// After 5s, allow dismiss (it's always allowed, but this is the auto-clear)
				dismissTimer = null;
			}, 5000);
		}
		if (!wallet.error) {
			errorVisible = false;
			lastError = null;
		}
	});

	function dismiss() {
		errorVisible = false;
	}
</script>

{#if wallet.isConnected}
	<button
		onclick={() => wallet.disconnect()}
		class="flex items-center gap-2 pl-1.5 pr-3.5 py-1.5 rounded-full border border-border/60 bg-surface-3/20 hover:border-text-dim/50 transition-colors text-xs text-text-dim"
	>
		<div class="w-1.5 h-1.5 rounded-full bg-accent shadow-[0_0_6px_var(--color-accent)]"></div>
		<span class="font-data text-[11px]">{wallet.shortAddress}</span>
	</button>
{:else}
	<button
		onclick={() => wallet.connect()}
		disabled={wallet.isConnecting}
		class="px-3 py-1.5 rounded-full border border-accent/40 text-accent text-xs font-medium hover:bg-accent-dim transition-colors disabled:opacity-50"
	>
		{wallet.isConnecting ? 'connecting...' : 'connect'}
	</button>
{/if}

{#if wallet.error && errorVisible}
	<div class="flex items-center gap-2 px-3 py-1.5 rounded-full border border-rose-400/30 bg-rose-400/10">
		<div class="w-1.5 h-1.5 rounded-full bg-rose-400 shadow-[0_0_6px_var(--color-rose-400)] shrink-0"></div>
		<span class="text-rose-400 text-[11px]">{wallet.error}</span>
		<button
			onclick={dismiss}
			class="text-rose-400/60 hover:text-rose-400 text-[11px] font-bold transition-colors shrink-0 ml-1"
			aria-label="Dismiss error"
		>
			&times;
		</button>
	</div>
{/if}
