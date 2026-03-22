<script lang="ts">
	import { Search, X } from 'lucide-svelte';
	let { value = $bindable(''), placeholder = 'Search tasks...' } = $props();

	let internal = $state(value);
	let timer: ReturnType<typeof setTimeout>;

	$effect(() => {
		internal = value;
	});

	function onInput(e: Event) {
		const v = (e.target as HTMLInputElement).value;
		internal = v;
		clearTimeout(timer);
		timer = setTimeout(() => {
			value = v;
		}, 300);
	}

	function clear() {
		internal = '';
		value = '';
		clearTimeout(timer);
	}
</script>

<div class="relative w-full group">
	<div class="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted/50 group-focus-within:text-accent/70 transition-colors pointer-events-none">
		<Search size={16} strokeWidth={2} />
	</div>

	<input
		type="text"
		value={internal}
		oninput={onInput}
		{placeholder}
		class="w-full min-h-[44px] bg-surface-2 border border-border-dim/40 rounded-lg pl-10 pr-10 py-2.5 text-sm text-text placeholder:text-text-muted/50 focus:border-accent/40 focus:outline-none transition-colors"
	/>

	{#if internal}
		<button
			type="button"
			onclick={clear}
			class="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center rounded-full text-text-muted/60 hover:text-text hover:bg-white/10 transition-colors"
			aria-label="Clear search"
		>
			<X size={14} strokeWidth={2.5} />
		</button>
	{/if}
</div>
