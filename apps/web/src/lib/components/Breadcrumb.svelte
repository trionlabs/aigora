<script lang="ts">
	let { items }: {
		items: Array<{ label: string; href?: string }>;
	} = $props();
</script>

<nav aria-label="Breadcrumb" class="mb-4 ani">
	<ol class="flex items-center gap-1.5 text-xs">
		{#each items as item, i}
			{#if i > 0}
				<li aria-hidden="true" class="text-text-muted/40 select-none">/</li>
			{/if}
			<li>
				{#if item.href && i < items.length - 1}
					<a href={item.href} class="text-text-muted hover:text-white transition-colors">{item.label}</a>
				{:else}
					<span class="text-text-dim" aria-current="page">{item.label}</span>
				{/if}
			</li>
		{/each}
	</ol>
</nav>
