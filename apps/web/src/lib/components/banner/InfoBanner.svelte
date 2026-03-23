<script lang="ts">
	import type { Snippet } from 'svelte';
	import { onMount, onDestroy } from 'svelte';
	import { Motion } from 'svelte-motion';
	import { BookOpen } from 'lucide-svelte';

	let { children }: { children: Snippet } = $props();

	let sentinelEl: HTMLDivElement | undefined = $state();
	let isSticky = $state(false);
	let observer: IntersectionObserver | undefined;

	onMount(() => {
		if (!sentinelEl) return;
		observer = new IntersectionObserver(
			([entry]) => { isSticky = !entry.isIntersecting; },
			{ threshold: 0, rootMargin: '-56px 0px 0px 0px' }
		);
		observer.observe(sentinelEl);
	});

	onDestroy(() => observer?.disconnect());
</script>

<div class="relative h-full">
	<div bind:this={sentinelEl} class="absolute top-0 h-px w-full pointer-events-none" aria-hidden="true"></div>

	<div
		class="pt-4 pb-5 px-4 transition-[position] duration-150
			{isSticky ? 'sticky top-14 max-h-[calc(100vh-3.5rem)]' : 'max-h-[calc(100vh-3.5rem)]'}
			overflow-y-auto"
		style="scrollbar-width: thin; scrollbar-color: rgba(130,130,130,0.15) transparent;"
	>
		<!-- Header badge -->
		<Motion
			let:motion
			initial={{ opacity: 0, x: 6 }}
			animate={{ opacity: 1, x: 0 }}
			transition={{ duration: 0.4, delay: 0.05 }}
		>
			<div use:motion class="flex items-center gap-2 mb-5">
				<div class="flex items-center gap-1.5 px-2 py-1 rounded-md bg-accent/[0.06] border border-accent/[0.12]">
					<BookOpen size={10} strokeWidth={2} class="text-accent/70" />
					<span class="text-[8px] font-bold uppercase tracking-[0.14em] text-accent/60">Guide</span>
				</div>
				<div class="h-px flex-1 bg-gradient-to-r from-accent/15 via-accent/8 to-transparent"></div>
			</div>
		</Motion>

		<div class="space-y-4">
			{@render children()}
		</div>
	</div>
</div>
