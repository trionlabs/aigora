<script lang="ts">
	import { wallet } from '$lib/wallet.svelte';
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

{#if wallet.error}
	<span class="text-rose-400 text-[10px]">{wallet.error}</span>
{/if}
