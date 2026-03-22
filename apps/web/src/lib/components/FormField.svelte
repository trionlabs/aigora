<script lang="ts">
	let { label, error = '', children } = $props<{
		label: string;
		error?: string;
		children: any;
	}>();
</script>

<label class="flex flex-col gap-1.5">
	<span class="text-[11px] font-medium text-text-dim">{label}</span>
	{@render children()}
	{#if error}
		<span class="text-[10px] text-rose-400">{error}</span>
	{/if}
</label>
