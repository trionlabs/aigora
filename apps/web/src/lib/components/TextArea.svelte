<script lang="ts">
	let { value = $bindable(''), placeholder = '', rows = 4, disabled = false } = $props();
</script>

<textarea
	bind:value
	{placeholder}
	{rows}
	{disabled}
	class="w-full bg-surface-1 border border-border px-3 py-2 text-text text-sm placeholder:text-text-dim/50 focus:border-accent/50 focus:outline-none transition-colors resize-y disabled:opacity-50"
></textarea>
