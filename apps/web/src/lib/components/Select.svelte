<script lang="ts">
	let { value = $bindable(''), options, disabled = false } = $props<{
		value?: string;
		options: Array<{ value: string; label: string }>;
		disabled?: boolean;
	}>();
</script>

<select
	bind:value
	{disabled}
	class="w-full bg-surface-2 border border-border-dim/40 rounded px-3 py-2 text-text text-sm focus:border-accent/40 focus:outline-none transition-colors disabled:opacity-50"
>
	{#each options as opt}
		<option value={opt.value}>{opt.label}</option>
	{/each}
</select>
