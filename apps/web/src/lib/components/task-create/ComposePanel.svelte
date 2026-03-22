<script lang="ts">
	import { MAX_DESCRIPTION_LENGTH } from '$lib/constants';

	const MIN_CHARS = 10;

	let {
		description = $bindable(''),
		enriching,
		walletConnected = false,
		onEnrich,
	}: {
		description: string;
		enriching: boolean;
		walletConnected: boolean;
		onEnrich: () => void;
	} = $props();

	let charCount = $derived(description.length);
	let canGenerate = $derived(charCount >= MIN_CHARS && !enriching && walletConnected);
	let charsNeeded = $derived(Math.max(0, MIN_CHARS - charCount));

	const prompts = [
		'What is the end goal or deliverable?',
		'Who is the target audience?',
		'Any specific tools, formats, or constraints?',
		'What does "done" look like?',
	];
</script>

<div class="flex flex-col gap-4">
	<!-- Guiding prompts -->
	<div class="glass p-4">
		<div class="text-[10px] text-text-muted uppercase tracking-wider mb-2">Consider including</div>
		<div class="flex flex-wrap gap-2">
			{#each prompts as prompt}
				<button
					onclick={() => { if (description.length > 0 && !description.endsWith('\n')) description += '\n'; description += `- ${prompt} `; }}
					class="text-[10px] px-2.5 py-1 rounded-full border border-border-dim/30 text-text-dim hover:text-accent hover:border-accent/30 transition-colors"
				>
					{prompt}
				</button>
			{/each}
		</div>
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
		{#if !walletConnected}
			<span class="text-text-muted text-[10px]">Connect wallet to continue</span>
		{:else if charsNeeded > 0}
			<span class="text-text-muted text-[10px]">Describe your task to continue</span>
		{/if}
	</div>
</div>
