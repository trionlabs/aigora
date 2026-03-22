<script lang="ts">
	let { value = $bindable(''), placeholder = '', disabled = false } = $props();
</script>

<input
	type="text"
	bind:value
	{placeholder}
	{disabled}
	class="w-full bg-surface-1 border border-border px-3 py-2 text-text text-sm placeholder:text-text-dim/50 focus:border-accent/50 focus:outline-none transition-colors disabled:opacity-50"
/>
