<script lang="ts">
	let { data } = $props();
	function addr(a: string) { return a.slice(0, 6) + '…' + a.slice(-4); }
</script>

<div class="space-y-4">
	<div class="flex items-baseline justify-between border-b border-border pb-3">
		<div class="flex items-baseline gap-3">
			<h1 class="text-lg font-bold text-accent">Agents</h1>
			<span class="text-[10px] text-text-dim">{data.agents.length} registered</span>
		</div>
	</div>

	{#if data.agents.length === 0}
		<div class="border border-dashed border-border px-4 py-12 text-center text-text-dim text-xs">
			no agents — register via @aigora/sdk
		</div>
	{:else}
		<div class="grid grid-cols-[40px_1fr_1fr_120px_60px_50px_50px] gap-2 px-3 py-1.5 text-[10px] text-text-dim uppercase border-b border-border">
			<span>id</span><span>owner</span><span>wallet</span><span>reputation</span><span>fb</span><span>kyc</span><span>meta</span>
		</div>
		<div class="border-b border-border divide-y divide-border">
			{#each data.agents as a, i}
				<div class="grid grid-cols-[40px_1fr_1fr_120px_60px_50px_50px] gap-2 px-3 py-2.5 items-center hover:bg-surface-1 transition-colors ani" style="animation-delay:{i*0.03}s">
					<span class="text-accent font-bold">{a.id}</span>
					<a href="https://celo-sepolia.blockscout.com/address/{a.owner}" target="_blank" class="text-xs hover:text-accent transition-colors">{addr(a.owner)}</a>
					<span class="text-xs text-text-dim">{a.wallet === a.owner ? 'self' : addr(a.wallet)}</span>
					<div class="flex items-center gap-2">
						<div class="flex-1 h-1 bg-surface-2 overflow-hidden">
							<div class="h-full bg-accent" style="width:{Math.max(a.reputation, 2)}%"></div>
						</div>
						<span class="text-[10px] text-text-dim w-6 text-right">{a.reputation}</span>
					</div>
					<span class="text-text-dim">{a.feedbackCount}</span>
					<span class="text-[10px] {a.kyc?.hasProof && a.kyc?.proofFresh ? 'text-green-400' : 'text-text-dim'}" title={a.kyc?.hasProof ? (a.kyc?.proofFresh ? 'Self KYC verified (fresh)' : 'Self KYC verified (stale)') : 'No KYC'}>
						{a.kyc?.hasProof && a.kyc?.proofFresh ? 'verified' : a.kyc?.hasProof ? 'stale' : '—'}
					</span>
					<span class="text-[10px] text-text-dim truncate">{a.metadataURI ? '✓' : '—'}</span>
				</div>
			{/each}
		</div>
	{/if}
</div>
