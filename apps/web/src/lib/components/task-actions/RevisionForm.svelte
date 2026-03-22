<script lang="ts">
	let {
		open = $bindable(false),
		revisionCount,
		maxRevisions = 3,
		loading = false,
		step = '',
		error = null,
		onSubmit,
		onClose,
	}: {
		open: boolean;
		revisionCount: number;
		maxRevisions?: number;
		loading?: boolean;
		step?: string;
		error?: string | null;
		onSubmit: (feedback: string) => void;
		onClose: () => void;
	} = $props();

	let feedback = $state('');

	let feedbackValid = $derived(feedback.trim().length >= 10);
	let canSubmit = $derived(feedbackValid && !loading);

	const inputCls = 'w-full bg-surface-2 border border-border-dim/40 rounded px-3 py-2 text-sm text-text focus:border-accent/40 focus:outline-none transition-colors';

	function handleSubmit() {
		if (!canSubmit) return;
		onSubmit(feedback.trim());
	}

	function handleClose() {
		if (!loading) onClose();
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') handleClose();
	}
</script>

{#if open}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class="fixed inset-0 z-100 flex items-center justify-center p-4"
		onkeydown={handleKeydown}
	>
		<div
			class="absolute inset-0 bg-surface/80 backdrop-blur-sm"
			onclick={handleClose}
			role="presentation"
		></div>

		<div class="relative w-full max-w-md" role="dialog" aria-labelledby="revision-title" aria-describedby="revision-sub">
			<div class="glass p-6 rounded-xl" style="background: rgba(14,16,24,0.95);">
				<h3 id="revision-title" class="text-sm font-bold text-white mb-0.5">Request Revision</h3>
				<p id="revision-sub" class="text-text-dim text-xs mb-4 font-data">
					Revision {revisionCount + 1} of {maxRevisions}
				</p>

				<div class="flex flex-col gap-4">
					<!-- Feedback -->
					<div>
						<label for="revision-feedback" class="block text-[10px] text-text-muted uppercase tracking-wider mb-1.5">
							Feedback
						</label>
						<div class="relative">
							<textarea
								id="revision-feedback"
								rows={5}
								bind:value={feedback}
								placeholder="Explain what needs to change — be specific about what's missing or incorrect..."
								disabled={loading}
								class="{inputCls} resize-y disabled:opacity-50"
							></textarea>
							{#if feedback.length > 0 && feedback.trim().length < 10}
								<p class="text-[10px] text-text-muted mt-1">
									{10 - feedback.trim().length} more chars needed
								</p>
							{/if}
						</div>
					</div>

					<!-- Error -->
					{#if error}
						<div class="glass p-3 rounded" style="border-color: rgba(251,113,133,0.3);">
							<p class="text-rose-400 text-xs">{error}</p>
						</div>
					{/if}

					<!-- Loading step -->
					{#if loading && step}
						<div class="flex items-center gap-2 py-1">
							<span class="w-3.5 h-3.5 border-2 border-accent border-t-transparent rounded-full animate-spin"></span>
							<span class="text-xs text-text-dim">{step}</span>
						</div>
					{/if}

					<!-- Actions -->
					<div class="flex gap-2.5 pt-1">
						<button
							onclick={handleSubmit}
							disabled={!canSubmit}
							class="flex-1 px-4 py-2.5 rounded-lg bg-accent text-surface font-semibold text-xs hover:brightness-110 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
						>
							{#if loading}
								<span class="flex items-center justify-center gap-2">
									<span class="w-3.5 h-3.5 border-2 border-surface border-t-transparent rounded-full animate-spin"></span>
									Submitting...
								</span>
							{:else}
								Request Revision
							{/if}
						</button>
						<button
							onclick={handleClose}
							disabled={loading}
							class="px-4 py-2.5 rounded-lg border border-border-dim/40 text-text-dim text-xs hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
						>
							Cancel
						</button>
					</div>
				</div>
			</div>
		</div>
	</div>
{/if}
