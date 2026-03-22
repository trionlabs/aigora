<script lang="ts">
	import { ChevronDown } from 'lucide-svelte';
	let { value = $bindable('newest'), options = [] as Array<{value: string; label: string}> } = $props();

	let currentLabel = $derived(options.find(o => o.value === value)?.label ?? value);
</script>

<div class="relative inline-block">
	<!-- visible display -->
	<div class="flex items-center gap-1.5 min-h-[44px] bg-surface-2 border border-border-dim/40 rounded-lg px-3 py-2 text-xs text-text-dim pointer-events-none select-none">
		<span class="text-accent">{currentLabel}</span>
		<ChevronDown size={14} strokeWidth={2.5} class="text-text-muted/50" />
	</div>

	<!-- native select overlay -->
	<select
		bind:value
		class="absolute inset-0 w-full h-full opacity-0 cursor-pointer focus-visible:ring-2 focus-visible:ring-accent/50 rounded-lg"
	>
		{#each options as opt}
			<option value={opt.value}>{opt.label}</option>
		{/each}
	</select>
</div>
