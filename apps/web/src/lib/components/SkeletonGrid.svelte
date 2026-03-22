<script lang="ts">
	import SkeletonCard from './SkeletonCard.svelte';
	let {
		count = 6,
		cols = 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
		lines = 3,
	}: {
		count?: number;
		cols?: string;
		lines?: number;
	} = $props();
</script>

<div class="grid {cols} gap-3">
	{#each Array(count) as _, i}
		<div class="ani" style="animation-delay:{i * 50}ms">
			<SkeletonCard {lines} />
		</div>
	{/each}
</div>
