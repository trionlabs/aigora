<script lang="ts">
	import { wallet } from '$lib/wallet.svelte';
</script>

{#if wallet.isConnected}
	<button
		onclick={() => wallet.disconnect()}
		class="flex items-center gap-1.5 px-2 py-0.5 border border-border hover:border-accent/50 transition-colors text-text-dim hover:text-text"
	>
		<div class="w-1.5 h-1.5 rounded-full bg-green-500"></div>
		<span>{wallet.shortAddress}</span>
	</button>
{:else}
	<button
		onclick={() => wallet.connect()}
		disabled={wallet.isConnecting}
		class="px-2 py-0.5 border border-accent/40 text-accent hover:bg-accent/10 transition-colors disabled:opacity-50"
	>
		{wallet.isConnecting ? 'connecting...' : 'connect wallet'}
	</button>
{/if}

{#if wallet.error}
	<span class="text-red-400 text-[10px]">{wallet.error}</span>
{/if}
