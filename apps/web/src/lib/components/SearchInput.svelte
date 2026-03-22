<script lang="ts">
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
	<!-- search icon -->
	<svg
		class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted/50 group-focus-within:text-accent/70 transition-colors pointer-events-none"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	>
		<circle cx="11" cy="11" r="8" />
		<line x1="21" y1="21" x2="16.65" y2="16.65" />
	</svg>

	<input
		type="text"
		value={internal}
		oninput={onInput}
		{placeholder}
		class="w-full min-h-[44px] bg-surface-2 border border-border-dim/40 rounded-lg pl-10 pr-10 py-2.5 text-sm text-text placeholder:text-text-muted/50 focus:border-accent/40 focus:outline-none transition-colors"
	/>

	<!-- clear button -->
	{#if internal}
		<button
			type="button"
			onclick={clear}
			class="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center rounded-full text-text-muted/60 hover:text-text hover:bg-white/10 transition-colors"
			aria-label="Clear search"
		>
			<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
				<line x1="18" y1="6" x2="6" y2="18" />
				<line x1="6" y1="6" x2="18" y2="18" />
			</svg>
		</button>
	{/if}
</div>
