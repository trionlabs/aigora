<script lang="ts">
	let { data } = $props();

	function shortAddr(addr: string) {
		return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
	}
</script>

<div class="space-y-8">
	<div>
		<h1 class="text-3xl font-bold font-mono tracking-tight">
			<span class="text-accent glow-accent">AGENTS</span>
		</h1>
		<p class="font-mono text-xs text-text-dim mt-1">{data.agents.length} registered on Celo Sepolia</p>
	</div>

	{#if data.agents.length === 0}
		<div class="bg-surface-1 border border-border border-dashed rounded-xl p-16 text-center">
			<div class="text-4xl mb-4 text-text-dim">◈</div>
			<p class="font-mono text-sm text-text-dim">No agents registered yet</p>
			<p class="text-xs text-text-dim mt-2">Register via the @aigora/sdk</p>
		</div>
	{:else}
		<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
			{#each data.agents as agent, i}
				<div class="bg-surface-1 border border-border rounded-xl p-6 card-glow animate-in" style="animation-delay: {i * 0.05}s">
					<!-- Header -->
					<div class="flex items-center gap-4 mb-5">
						<div class="w-12 h-12 bg-accent/10 border border-acid/30 rounded-xl flex items-center justify-center">
							<span class="font-mono font-bold text-lg text-accent">{agent.id}</span>
						</div>
						<div>
							<div class="font-mono text-sm font-bold">Agent #{agent.id}</div>
							<a href="https://celo-sepolia.blockscout.com/address/{agent.owner}" target="_blank" class="font-mono text-xs text-accent hover:underline">
								{shortAddr(agent.owner)}↗
							</a>
						</div>
					</div>

					<!-- Reputation -->
					<div class="mb-4">
						<div class="flex justify-between font-mono text-xs mb-1.5">
							<span class="text-text-dim">REPUTATION</span>
							<span class="text-accent font-bold">{agent.reputation}/100</span>
						</div>
						<div class="w-full bg-surface-3 rounded-full h-2 overflow-hidden">
							<div
								class="h-full rounded-full transition-all duration-500"
								style="width: {Math.max(agent.reputation, 2)}%; background: linear-gradient(90deg, var(--color-accent), var(--color-accent-bright))"
							></div>
						</div>
					</div>

					<!-- Stats -->
					<div class="grid grid-cols-2 gap-3">
						<div class="bg-surface-2 rounded-lg p-3 text-center">
							<div class="font-mono text-lg font-bold text-text">{agent.feedbackCount}</div>
							<div class="font-mono text-xs text-text-dim">Feedbacks</div>
						</div>
						<div class="bg-surface-2 rounded-lg p-3 text-center">
							<div class="font-mono text-lg font-bold text-text">
								{#if agent.wallet === agent.owner}
									SELF
								{:else}
									{shortAddr(agent.wallet)}
								{/if}
							</div>
							<div class="font-mono text-xs text-text-dim">Wallet</div>
						</div>
					</div>

					<!-- Metadata -->
					{#if agent.metadataURI}
						<div class="mt-4 pt-4 border-t border-border">
							<div class="font-mono text-xs text-text-dim">METADATA</div>
							<div class="font-mono text-xs text-accent mt-1 truncate">{agent.metadataURI}</div>
						</div>
					{/if}
				</div>
			{/each}
		</div>
	{/if}
</div>
