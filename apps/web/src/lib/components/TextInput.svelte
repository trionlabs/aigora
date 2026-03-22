<script lang="ts">
	let { value = $bindable(''), placeholder = '', disabled = false } = $props();
</script>

<input
	type="text"
	bind:value
	{placeholder}
	{disabled}
	class="w-full bg-surface-2 border border-border-dim/40 rounded px-3 py-2 text-text text-sm placeholder:text-text-muted/50 focus:border-accent/40 focus:outline-none transition-colors disabled:opacity-50"
/>
