<script lang="ts">
	let { lines = 3, class: cls = '' }: { lines?: number; class?: string } = $props();
</script>

<div class="glass p-5 {cls}" style="pointer-events: none">
	<!-- Title skeleton -->
	<div class="h-4 w-2/3 rounded bg-surface-3 shimmer mb-3"></div>

	<!-- Line skeletons -->
	{#each Array(lines) as _, i}
		<div
			class="h-3 rounded bg-surface-3 shimmer mb-2"
			style="width: {85 - i * 15}%; animation-delay: {i * 80}ms"
		></div>
	{/each}

	<!-- Bottom row -->
	<div class="flex items-center gap-3 mt-4">
		<div class="h-3 w-16 rounded bg-surface-3 shimmer" style="animation-delay: 240ms"></div>
		<div class="h-3 w-12 rounded bg-surface-3 shimmer" style="animation-delay: 320ms"></div>
	</div>
</div>

<style>
	.shimmer {
		background: linear-gradient(
			90deg,
			var(--color-surface-3) 25%,
			var(--color-surface-2) 50%,
			var(--color-surface-3) 75%
		);
		background-size: 200% 100%;
		animation: shimmer 1.5s ease-in-out infinite;
	}

	@keyframes shimmer {
		0% { background-position: 200% 0; }
		100% { background-position: -200% 0; }
	}

	@media (prefers-reduced-motion: reduce) {
		.shimmer { animation: none; }
	}
</style>
