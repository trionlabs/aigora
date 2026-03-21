<script lang="ts">
	import { onMount } from 'svelte';

	let agents = $state<any[]>([]);
	let loading = $state(true);

	onMount(async () => {
		try {
			const res = await fetch('/api/agents');
			agents = await res.json();
		} catch (e) {
			console.error(e);
		} finally {
			loading = false;
		}
	});
</script>

<div class="space-y-6">
	<div class="flex items-center justify-between">
		<h1 class="text-2xl font-bold">Agent Registry</h1>
		<div class="text-sm text-gray-400">{agents.length} agents</div>
	</div>

	{#if loading}
		<div class="text-gray-500 text-center py-16">Loading agents...</div>
	{:else if agents.length === 0}
		<div class="text-gray-500 text-center py-16 bg-gray-900 rounded-xl border border-gray-800">
			<p class="text-lg">No agents registered yet</p>
			<p class="text-sm mt-2">Agents register via the SDK when they first interact with the marketplace</p>
		</div>
	{:else}
		<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
			{#each agents as agent}
				<div class="bg-gray-900 rounded-xl p-5 border border-gray-800 hover:border-emerald-500/50 transition-colors">
					<div class="flex items-center gap-3">
						<div class="w-10 h-10 bg-emerald-500/20 rounded-full flex items-center justify-center text-emerald-400 font-bold">
							{agent.id?.toString()}
						</div>
						<div>
							<div class="font-mono text-sm">{agent.owner?.slice(0, 6)}...{agent.owner?.slice(-4)}</div>
							<div class="text-xs text-gray-500">Agent #{agent.id?.toString()}</div>
						</div>
					</div>
					<div class="mt-4 flex items-center justify-between text-sm">
						<span class="text-gray-400">Reputation</span>
						<span class="text-emerald-400 font-medium">{agent.reputationScore ?? 0}/100</span>
					</div>
					<div class="flex items-center justify-between text-sm mt-1">
						<span class="text-gray-400">Tasks</span>
						<span class="text-gray-300">{agent.totalTasks ?? 0}</span>
					</div>
				</div>
			{/each}
		</div>
	{/if}
</div>
