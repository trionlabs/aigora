<script lang="ts">
	let {
		open = $bindable(false),
		title,
		description,
		confirmLabel = 'Confirm',
		variant = 'accent',
		loading = false,
		onConfirm,
	}: {
		open: boolean;
		title: string;
		description: string;
		confirmLabel?: string;
		variant?: 'accent' | 'danger';
		loading?: boolean;
		onConfirm: () => void;
	} = $props();

	function handleClose() {
		if (!loading) open = false;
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

		<div class="relative w-full max-w-md" role="alertdialog" aria-labelledby="confirm-title" aria-describedby="confirm-desc">
			<div class="glass p-6 rounded-xl" style="background: rgba(14,16,24,0.95);">
				<h3 id="confirm-title" class="text-sm font-bold text-white mb-1">{title}</h3>
				<p id="confirm-desc" class="text-text-dim text-xs leading-relaxed mb-5">{description}</p>

				<div class="flex gap-2.5">
					<button
						onclick={onConfirm}
						disabled={loading}
						class="flex-1 px-4 py-2.5 rounded-lg font-semibold text-xs transition-all disabled:opacity-50 disabled:cursor-not-allowed
							{variant === 'danger'
								? 'bg-rose-500 text-white hover:bg-rose-400'
								: 'bg-accent text-surface hover:brightness-110'}"
					>
						{#if loading}
							<span class="flex items-center justify-center gap-2">
								<span class="w-3.5 h-3.5 border-2 {variant === 'danger' ? 'border-white' : 'border-surface'} border-t-transparent rounded-full animate-spin"></span>
								{confirmLabel}
							</span>
						{:else}
							{confirmLabel}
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
{/if}
