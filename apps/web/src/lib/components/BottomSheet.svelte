<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		open = $bindable(false),
		title = '',
		children,
		footer
	} = $props<{
		open: boolean;
		title?: string;
		children: Snippet;
		footer?: Snippet;
	}>();

	let sheetEl: HTMLDivElement | undefined = $state();

	function close() {
		open = false;
	}

	function onBackdropClick(e: MouseEvent) {
		if (e.target === e.currentTarget) close();
	}

	function onKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			close();
			return;
		}

		// Focus trap
		if (e.key === 'Tab' && sheetEl) {
			const focusable = sheetEl.querySelectorAll<HTMLElement>(
				'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
			);
			if (focusable.length === 0) return;

			const first = focusable[0];
			const last = focusable[focusable.length - 1];

			if (e.shiftKey) {
				if (document.activeElement === first) {
					e.preventDefault();
					last.focus();
				}
			} else {
				if (document.activeElement === last) {
					e.preventDefault();
					first.focus();
				}
			}
		}
	}

	$effect(() => {
		if (open && sheetEl) {
			// Focus the first focusable element or the sheet itself
			const focusable = sheetEl.querySelector<HTMLElement>(
				'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
			);
			if (focusable) {
				focusable.focus();
			} else {
				sheetEl.focus();
			}
		}
	});

	// Lock body scroll when open
	$effect(() => {
		if (open) {
			document.body.style.overflow = 'hidden';
		} else {
			document.body.style.overflow = '';
		}
		return () => {
			document.body.style.overflow = '';
		};
	});
</script>

{#if open}
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions a11y_interactive_supports_focus -->
	<div
		class="fixed inset-0 z-50 flex items-end justify-center transition-opacity duration-300"
		class:opacity-100={open}
		role="dialog"
		aria-modal="true"
		aria-label={title || 'Bottom sheet'}
		tabindex="-1"
		onclick={onBackdropClick}
		onkeydown={onKeydown}
	>
		<!-- Backdrop -->
		<div class="absolute inset-0 bg-black/50" aria-hidden="true"></div>

		<!-- Sheet -->
		<div
			bind:this={sheetEl}
			tabindex="-1"
			class="relative z-10 w-full max-h-[85vh] bg-surface-1 border-t border-border-dim/40 rounded-t-2xl
			       flex flex-col outline-none
			       translate-y-0 transition-transform duration-300 ease-out"
			style="animation: slideUp 0.3s ease-out forwards;"
		>
			<!-- Drag handle -->
			<div class="flex justify-center pt-3 pb-1">
				<div class="w-10 h-1 rounded-full bg-surface-3"></div>
			</div>

			<!-- Header -->
			{#if title}
				<div class="px-5 pb-3 pt-1">
					<h2 class="text-sm font-medium text-text">{title}</h2>
				</div>
			{/if}

			<!-- Content -->
			<div class="flex-1 overflow-y-auto px-5 pb-4">
				{@render children()}
			</div>

			<!-- Footer -->
			{#if footer}
				<div class="border-t border-border-dim/40 px-5 py-3 flex items-center gap-3 justify-end">
					{@render footer()}
				</div>
			{/if}
		</div>
	</div>
{/if}

<style>
	@keyframes slideUp {
		from {
			transform: translateY(100%);
		}
		to {
			transform: translateY(0);
		}
	}
</style>
