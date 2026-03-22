<script lang="ts">
	let { description, ctaLabel = '', ctaHref = '' } = $props<{
		description: string;
		ctaLabel?: string;
		ctaHref?: string;
	}>();
</script>

<div class="glass flex items-center justify-between px-4 py-3 gap-3">
	<p class="text-xs text-text-200 flex-1 min-w-0 truncate">{description}</p>
	{#if ctaLabel}
		<a href={ctaHref} class="shrink-0 px-3.5 py-1.5 rounded text-xs font-semibold bg-cta-bg text-cta-text hover:opacity-90 transition-opacity">{ctaLabel}</a>
	{/if}
</div>
