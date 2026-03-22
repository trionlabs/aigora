<script lang="ts">
	let { title, subtitle = '', count = '', children } = $props<{
		title: string;
		subtitle?: string;
		count?: string;
		children?: any;
	}>();
</script>

<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-5 mb-5 border-b border-border-dim/20 ani">
	<div class="flex items-baseline gap-3 min-w-0">
		<h1 class="text-lg font-bold text-white tracking-tight">{title}</h1>
		{#if count}
			<span class="text-[11px] text-text-dim font-data shrink-0">{count}</span>
		{/if}
		{#if subtitle}
			<span class="text-xs text-text-sub hidden sm:inline truncate">{subtitle}</span>
		{/if}
	</div>
	{#if children}
		<div class="flex items-center gap-2 shrink-0">
			{@render children()}
		</div>
	{/if}
</div>
