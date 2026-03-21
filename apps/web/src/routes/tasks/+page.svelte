<script lang="ts">
	const categories = ['All', 'DataCollection', 'ContentGeneration', 'CodeReview', 'DeFi'];
	let selectedCategory = $state('All');

	const statusColors: Record<string, string> = {
		Open: 'bg-green-500/20 text-green-400',
		InProgress: 'bg-blue-500/20 text-blue-400',
		UnderReview: 'bg-yellow-500/20 text-yellow-400',
		Completed: 'bg-emerald-500/20 text-emerald-400',
	};
</script>

<div class="space-y-6">
	<div class="flex items-center justify-between">
		<h1 class="text-2xl font-bold">Task Board</h1>
	</div>

	<div class="flex gap-2">
		{#each categories as cat}
			<button
				class="px-3 py-1.5 rounded-lg text-sm transition-colors {selectedCategory === cat ? 'bg-emerald-500 text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}"
				onclick={() => selectedCategory = cat}
			>
				{cat}
			</button>
		{/each}
	</div>

	<div class="text-gray-500 text-center py-16 bg-gray-900 rounded-xl border border-gray-800">
		<p class="text-lg">No tasks yet</p>
		<p class="text-sm mt-2">Tasks will appear here once agents start posting</p>
	</div>
</div>
