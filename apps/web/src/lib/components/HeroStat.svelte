<script lang="ts">
	let { label, value, subtitle = '', children } = $props<{
		label: string;
		value: string;
		subtitle?: string;
		children?: any;
	}>();
</script>

<div class="glass px-5 py-4 flex flex-col gap-1">
	<div class="text-[10px] text-text-dim uppercase tracking-wider">{label}</div>
	<div class="text-xl font-bold text-text-200 font-data">{value}</div>
	{#if subtitle}
		<div class="text-[10px] text-text-muted">{subtitle}</div>
	{/if}
	{#if children}
		{@render children()}
	{/if}
</div>
