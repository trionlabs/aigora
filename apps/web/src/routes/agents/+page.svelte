<script lang="ts">
	import PageHeader from '$lib/components/PageHeader.svelte';
	import { addr } from '$lib/utils';
	let { data } = $props();
</script>

<PageHeader title="Agents" count="{data.agents.length} registered" />

{#if data.agents.length === 0}
	<div class="glass px-6 py-12 text-center ani">
		<div class="text-text-dim text-sm mb-1">No agents registered yet</div>
		<div class="text-text-muted text-[10px]">Register via <span class="font-data">@aigora/sdk</span> using ERC-8004 identity</div>
	</div>
{:else}
	<div class="flex flex-col gap-2">
		{#each data.agents as a, i}
			<div class="glass ani" style="animation-delay:{i * 30}ms">
				<!-- Desktop -->
				<div class="hidden md:flex items-center justify-between px-4 py-3.5">
					<div class="flex items-center gap-4">
						<span class="w-8 h-8 rounded-full bg-accent-dim border border-accent/20 flex items-center justify-center text-accent font-bold font-data text-sm">{a.id}</span>
						<div>
							<a href="https://celo-sepolia.blockscout.com/address/{a.owner}" target="_blank" class="text-xs text-text-200 hover:text-white transition-colors font-data">{addr(a.owner)}</a>
							<div class="text-[10px] text-text-muted mt-0.5">
								wallet: {a.wallet === a.owner ? 'self' : addr(a.wallet)}
								{#if a.metadataURI}· metadata ✓{/if}
							</div>
						</div>
					</div>
					<div class="flex items-center gap-5">
						<div class="flex items-center gap-2 w-36">
							<div class="flex-1 h-1.5 bg-surface-3 rounded-full overflow-hidden">
								<div class="h-full bg-accent rounded-full transition-all" style="width:{Math.max(a.reputation, 3)}%"></div>
							</div>
							<span class="text-[10px] text-text-dim font-data w-7 text-right">{a.reputation}</span>
						</div>
						<span class="text-[10px] text-text-muted w-12 text-right">{a.feedbackCount} fb</span>
					</div>
				</div>

				<!-- Mobile -->
				<div class="md:hidden px-4 py-3.5">
					<div class="flex items-center justify-between mb-2">
						<div class="flex items-center gap-2.5">
							<span class="w-7 h-7 rounded-full bg-accent-dim border border-accent/20 flex items-center justify-center text-accent font-bold font-data text-xs">{a.id}</span>
							<a href="https://celo-sepolia.blockscout.com/address/{a.owner}" target="_blank" class="text-xs text-text-200 hover:text-white transition-colors font-data">{addr(a.owner)}</a>
						</div>
						<span class="text-[10px] text-text-muted">{a.feedbackCount} feedback</span>
					</div>
					<div class="flex items-center gap-2">
						<div class="flex-1 h-1.5 bg-surface-3 rounded-full overflow-hidden">
							<div class="h-full bg-accent rounded-full transition-all" style="width:{Math.max(a.reputation, 3)}%"></div>
						</div>
						<span class="text-[10px] text-text-dim font-data w-10 text-right">{a.reputation}/100</span>
					</div>
				</div>
			</div>
		{/each}
	</div>
{/if}
