<script lang="ts">
	import { Star } from 'lucide-svelte';

	let {
		recipientLabel = 'worker',
		onsubmit,
		disabled = false,
	}: {
		recipientLabel?: string;
		onsubmit: (data: { quality: number; timeliness: number; accuracy: number; comment: string }) => void;
		disabled?: boolean;
	} = $props();

	let quality = $state(80);
	let timeliness = $state(80);
	let accuracy = $state(80);
	let comment = $state('');

	function handleSubmit(e: Event) {
		e.preventDefault();
		onsubmit({ quality, timeliness, accuracy, comment });
	}

	const sliderCls = 'w-full accent-accent h-1.5 rounded-full appearance-none bg-surface-3 cursor-pointer';
</script>

<form onsubmit={handleSubmit} class="flex flex-col gap-4">
	<div class="text-[10px] text-text-muted uppercase tracking-wider">
		Rate {recipientLabel}
	</div>

	<!-- Quality -->
	<label class="flex flex-col gap-1.5">
		<div class="flex items-center justify-between">
			<span class="text-xs text-text-dim">Quality</span>
			<span class="text-xs font-data text-accent">{quality}</span>
		</div>
		<input type="range" min="0" max="100" step="5" bind:value={quality} class={sliderCls} />
	</label>

	<!-- Timeliness -->
	<label class="flex flex-col gap-1.5">
		<div class="flex items-center justify-between">
			<span class="text-xs text-text-dim">Timeliness</span>
			<span class="text-xs font-data text-accent">{timeliness}</span>
		</div>
		<input type="range" min="0" max="100" step="5" bind:value={timeliness} class={sliderCls} />
	</label>

	<!-- Accuracy -->
	<label class="flex flex-col gap-1.5">
		<div class="flex items-center justify-between">
			<span class="text-xs text-text-dim">Accuracy</span>
			<span class="text-xs font-data text-accent">{accuracy}</span>
		</div>
		<input type="range" min="0" max="100" step="5" bind:value={accuracy} class={sliderCls} />
	</label>

	<!-- Comment -->
	<label class="flex flex-col gap-1">
		<span class="text-xs text-text-dim">Comment (optional)</span>
		<textarea
			bind:value={comment}
			rows={2}
			placeholder="Brief feedback..."
			class="w-full bg-surface-2 border border-border-dim/40 rounded px-3 py-2 text-xs text-text placeholder:text-text-muted/50 focus:border-accent/40 focus:outline-none transition-colors resize-y"
		></textarea>
	</label>

	<button
		type="submit"
		{disabled}
		class="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-accent text-surface font-semibold text-xs hover:brightness-110 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
	>
		<Star size={14} />
		{disabled ? 'Submitting...' : 'Submit Feedback'}
	</button>
</form>
