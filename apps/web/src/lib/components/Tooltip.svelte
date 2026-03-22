<script lang="ts">
	import type { Snippet } from 'svelte';
	let { text, children }: { text: string; children: Snippet } = $props();
</script>

<div class="tooltip-wrap">
	{@render children()}
	<span class="tooltip-text">{text}</span>
</div>

<style>
	.tooltip-wrap {
		position: relative;
		display: inline-flex;
	}

	.tooltip-text {
		position: absolute;
		bottom: calc(100% + 6px);
		left: 50%;
		transform: translateX(-50%);
		padding: 4px 8px;
		border-radius: 6px;
		background: var(--color-surface-3);
		border: 0.5px solid var(--color-border-dim);
		color: var(--color-text);
		font-size: 10px;
		font-weight: 500;
		white-space: nowrap;
		pointer-events: none;
		opacity: 0;
		transition: opacity 0.15s ease;
		transition-delay: 0s;
		z-index: 50;
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
	}

	@media (hover: hover) {
		.tooltip-wrap:hover .tooltip-text {
			opacity: 1;
			transition-delay: 400ms;
		}
	}
</style>
