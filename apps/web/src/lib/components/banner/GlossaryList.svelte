<script lang="ts">
	import { Motion } from 'svelte-motion';
	import { BookMarked } from 'lucide-svelte';

	interface GlossaryItem {
		term: string;
		definition: string;
	}

	let { items }: { items: GlossaryItem[] } = $props();
</script>

<Motion
	let:motion
	initial={{ opacity: 0, y: 6 }}
	animate={{ opacity: 1, y: 0 }}
	transition={{ duration: 0.3, delay: 0.4 }}
>
	<div use:motion>
		<div class="flex items-center gap-1.5 mb-2">
			<BookMarked size={9} strokeWidth={2} class="text-text-muted/30" />
			<span class="text-[8px] font-bold uppercase tracking-[0.12em] text-text-muted/35">Terms</span>
			<div class="h-px flex-1 bg-white/[0.03]"></div>
		</div>

		<div class="space-y-1">
			{#each items as item, i}
				<Motion
					let:motion
					initial={{ opacity: 0, x: 4 }}
					animate={{ opacity: 1, x: 0 }}
					transition={{ duration: 0.25, delay: 0.45 + i * 0.04 }}
				>
					<div use:motion class="flex items-baseline gap-2 py-0.5">
						<span class="text-[9px] font-semibold font-data text-accent/55 shrink-0 min-w-[52px]">{item.term}</span>
						<span class="text-[9px] text-text-muted/55 leading-snug">{item.definition}</span>
					</div>
				</Motion>
			{/each}
		</div>
	</div>
</Motion>
