<script lang="ts">
	let { label, error = '', children } = $props<{
		label: string;
		error?: string;
		children: any;
	}>();
</script>

<div class="flex flex-col gap-1.5">
	<label class="text-[11px] font-medium text-text-dim">{label}</label>
	{@render children()}
	{#if error}
		<span class="text-[10px] text-rose-400">{error}</span>
	{/if}
</div>
