<script lang="ts">
	import { MAX_DESCRIPTION_LENGTH } from '$lib/constants';

	const MIN_CHARS = 10;

	let {
		description = $bindable(''),
		enriching,
		walletConnected = false,
		onEnrich,
		onCancel,
		onConnect,
	}: {
		description: string;
		enriching: boolean;
		walletConnected: boolean;
		onEnrich: () => void;
		onCancel?: () => void;
		onConnect: () => void;
	} = $props();

	let charCount = $derived(description.length);
	let canGenerate = $derived(charCount >= MIN_CHARS && !enriching && walletConnected);
	let charsNeeded = $derived(Math.max(0, MIN_CHARS - charCount));

	const hints = [
		'The end goal or deliverable',
		'Target audience',
		'Tools, formats, or constraints',
		'What "done" looks like',
	];
</script>

<div class="flex flex-col gap-4">
	<!-- Guiding hints (read-only) -->
	<div class="glass p-4">
		<div class="text-[10px] text-text-muted uppercase tracking-wider mb-2">Try to include</div>
		<ul class="flex flex-col gap-1">
			{#each hints as hint}
				<li class="text-[11px] text-text-dim flex items-center gap-2">
					<span class="w-1 h-1 rounded-full bg-text-muted/40 shrink-0"></span>
					{hint}
				</li>
			{/each}
		</ul>
	</div>

	<!-- Main textarea -->
	<div class="relative">
		<textarea
			bind:value={description}
			placeholder="Describe what you need done. Be specific about the deliverable, requirements, and what success looks like."
			rows={8}
			maxlength={MAX_DESCRIPTION_LENGTH}
			class="w-full bg-surface-2 border border-border-dim/40 rounded px-4 py-3 text-sm text-text placeholder:text-text-muted/40 focus:border-accent/40 focus:outline-none transition-colors resize-y"
		></textarea>
		<div class="absolute bottom-2 right-3 flex items-center gap-2">
			{#if charsNeeded > 0}
				<span class="text-[10px] text-text-muted font-data">{charsNeeded} more chars needed</span>
			{/if}
			<span class="text-[10px] font-data {charCount > MAX_DESCRIPTION_LENGTH * 0.9 ? 'text-rose-400' : 'text-text-muted'}">
				{charCount}/{MAX_DESCRIPTION_LENGTH}
			</span>
		</div>
	</div>

	<!-- Action -->
	<div class="flex items-center gap-3">
		{#if !walletConnected}
			<button onclick={onConnect}
				class="px-5 py-2.5 rounded bg-accent text-surface font-semibold text-sm hover:brightness-110 transition-all">
				Connect Wallet
			</button>
		{:else}
			<button onclick={onEnrich} disabled={!canGenerate}
				class="px-5 py-2.5 rounded bg-accent text-surface font-semibold text-sm hover:brightness-110 transition-all disabled:opacity-40 disabled:cursor-not-allowed">
				{#if enriching}
					<span class="flex items-center gap-2">
						<span class="w-3.5 h-3.5 border-2 border-surface border-t-transparent rounded-full animate-spin"></span>
						Generating...
					</span>
				{:else}
					Generate Spec
				{/if}
			</button>
			{#if enriching && onCancel}
				<button onclick={onCancel}
					class="px-4 py-2.5 rounded border border-border-dim/40 text-text-dim text-sm hover:text-rose-400 hover:border-rose-400/30 transition-colors">
					Cancel
				</button>
			{/if}
			{#if !enriching}
				<span class="text-[10px] text-text-muted font-data">0.01 USDC</span>
			{/if}
		{/if}
	</div>
</div>
