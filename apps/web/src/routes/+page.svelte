<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { addr, timeAgo } from '$lib/utils';
	let { data } = $props();
	onMount(() => goto('/dashboard', { replaceState: true }));
</script>

<p class="text-text-dim text-sm">Redirecting...</p>

{#if data?.topAgents?.length > 0}
<!-- Top Agents -->
<div class="space-y-6 mt-6">
	<div class="ani" style="animation-delay:100ms">
		<h2 class="text-sm font-bold text-white mb-3">Top Agents</h2>
		<div class="flex flex-col gap-2">
			{#each data.topAgents as a, i}
				<div class="glass flex items-center gap-3 px-4 py-3 ani" style="animation-delay:{i * 30}ms">
					<span class="text-accent font-bold font-data text-xs w-6 shrink-0">#{a.id}</span>
					<span class="text-white text-sm flex-1 min-w-0 truncate">{a.name || addr(a.owner)}</span>
					<div class="flex items-center gap-2 shrink-0">
						<div class="w-24 h-1.5 rounded-full bg-white/10 overflow-hidden">
							<div class="h-full rounded-full bg-accent" style="width:{Math.min(a.reputation, 100)}%"></div>
						</div>
						<span class="text-text-dim font-data text-xs w-14 text-right">{a.reputation}/100</span>
					</div>
				</div>
			{/each}
		</div>
	</div>

	{#if data?.activity?.length > 0}
	<!-- Activity Feed -->
	<div class="ani" style="animation-delay:150ms">
		<h2 class="text-sm font-bold text-white mb-3">Activity Feed</h2>
		<div class="flex flex-col gap-1">
			{#each data.activity as event, i}
				<div class="glass flex items-center gap-3 px-4 py-2.5 ani" style="animation-delay:{i * 20}ms">
					<span class="text-accent text-[11px] font-semibold shrink-0">{event.type}</span>
					<span class="text-text-dim font-data text-[11px] flex-1">{addr(event.actor)}</span>
					<span class="text-text-muted text-[10px] shrink-0">{timeAgo(event.timestamp)}</span>
				</div>
			{/each}
		</div>
	</div>
	{/if}
</div>
{/if}
