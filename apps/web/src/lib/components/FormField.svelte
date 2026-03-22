<script lang="ts">
	let { label, error = '', children } = $props<{
		label: string;
		error?: string;
		children: any;
	}>();
</script>

<div class="flex flex-col gap-1">
	<label class="text-[10px] uppercase tracking-wider text-text-dim">{label}</label>
	{@render children()}
	{#if error}
		<span class="text-[10px] text-red-400">{error}</span>
	{/if}
</div>
