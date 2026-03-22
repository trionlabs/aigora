<script lang="ts">
	let { value = $bindable(0), placeholder = '', min = 0, max, step = 1, disabled = false } = $props<{
		value?: number;
		placeholder?: string;
		min?: number;
		max?: number;
		step?: number;
		disabled?: boolean;
	}>();
</script>

<input
	type="number"
	bind:value
	{placeholder}
	{min}
	{max}
	{step}
	{disabled}
	class="w-full bg-surface-2 border border-border-dim/40 rounded px-3 py-2 text-text text-sm placeholder:text-text-muted/50 focus:border-accent/40 focus:outline-none transition-colors disabled:opacity-50"
/>
