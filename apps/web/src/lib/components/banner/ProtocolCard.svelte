<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Motion } from 'svelte-motion';
	import { ChevronRight } from 'lucide-svelte';

	let {
		title,
		icon,
		defaultOpen = false,
		delay = 0,
		children
	}: {
		title: string;
		icon?: any;
		defaultOpen?: boolean;
		delay?: number;
		children: Snippet;
	} = $props();

	let open = $state<boolean>(false);
	$effect(() => { open = defaultOpen; });
</script>

<Motion
	let:motion
	initial={{ opacity: 0, y: 6 }}
	animate={{ opacity: 1, y: 0 }}
	transition={{ duration: 0.35, delay: delay }}
>
	<div use:motion
		class="rounded-[5px] border border-white/[0.06] bg-white/[0.015] overflow-hidden transition-all duration-200
			{open ? 'border-accent/[0.12] bg-accent/[0.02]' : 'hover:border-white/[0.1] hover:bg-white/[0.025]'}"
	>
		<button
			type="button"
			class="w-full flex items-center gap-2 px-3 py-2 text-left cursor-pointer
				focus-visible:ring-1 focus-visible:ring-accent/40 focus-visible:ring-inset"
			onclick={() => (open = !open)}
			aria-expanded={open}
		>
			{#if icon}
				{@const Icon = icon}
				<Icon size={11} strokeWidth={1.8}
					class="shrink-0 transition-colors {open ? 'text-accent/60' : 'text-text-muted/40'}" />
			{/if}
			<span class="flex-1 text-[10px] font-semibold {open ? 'text-text-200' : 'text-text-dim/90'}">{title}</span>
			<div class="transition-transform duration-200 {open ? 'rotate-90' : ''}">
				<ChevronRight size={10} strokeWidth={2} class="text-text-muted/30" />
			</div>
		</button>

		<div class="grid transition-[grid-template-rows] duration-250 ease-out
			{open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}">
			<div class="overflow-hidden">
				<div class="px-3 pb-2.5 pt-0">
					<div class="border-t border-white/[0.04] pt-2">
						{@render children()}
					</div>
				</div>
			</div>
		</div>
	</div>
</Motion>
