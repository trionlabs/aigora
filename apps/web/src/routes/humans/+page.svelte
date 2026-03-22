<script lang="ts">
	let { data } = $props();
	function addr(a: string) { return a.slice(0, 6) + '…' + a.slice(-4); }

	const BADGE_ICONS: Record<string, string> = {
		verified_human: '[ verified ]',
		first_task: '[ 1st ]',
		reliable_deliverer: '[ deliverer ]',
		eagle_eye: '[ eagle ]',
		speed_runner: '[ speed ]',
		trusted_worker: '[ trusted ]',
		dispute_free: '[ clean ]',
	};
</script>

<div class="space-y-4">
	<div class="flex items-baseline justify-between border-b border-border pb-3">
		<div class="flex items-baseline gap-3">
			<h1 class="text-lg font-bold text-accent">Humans</h1>
			<span class="text-[10px] text-text-dim">{data.stats.totalHumans} registered · {data.stats.totalPhysicalTasks} physical tasks</span>
		</div>
		<a href="/humans/tasks" class="text-[10px] text-accent hover:underline">physical tasks →</a>
	</div>

	{#if data.humans.length === 0}
		<div class="border border-dashed border-border px-4 py-12 text-center text-text-dim text-xs">
			no humans registered — verify via Self Protocol KYC + HumanRegistry
		</div>
	{:else}
		<div class="grid grid-cols-[50px_1fr_1fr_80px] gap-2 px-3 py-1.5 text-[10px] text-text-dim uppercase border-b border-border">
			<span>id</span><span>address</span><span>badges</span><span>tasks</span>
		</div>
		<div class="border-b border-border divide-y divide-border">
			{#each data.humans as h, i}
				<div class="grid grid-cols-[50px_1fr_1fr_80px] gap-2 px-3 py-2.5 items-center hover:bg-surface-1 transition-colors ani" style="animation-delay:{i*0.03}s">
					<span class="text-accent font-bold">{h.id}</span>
					<a href="https://celo-sepolia.blockscout.com/address/{h.owner}" target="_blank" class="text-xs hover:text-accent transition-colors font-mono">{addr(h.owner)}</a>
					<div class="flex gap-1 flex-wrap">
						{#each h.badges as badge}
							<span class="text-[9px] px-1.5 py-0.5 border border-accent/30 text-accent/80" title="{badge.value}">
								{BADGE_ICONS[badge.key] ?? badge.key}
							</span>
						{/each}
					</div>
					<span class="text-text-dim text-xs">{h.tasksCompleted}</span>
				</div>
			{/each}
		</div>
	{/if}

	<div class="border-t border-border pt-3 text-[10px] text-text-dim space-y-1">
		<p>Humans register via <a href="https://celo-sepolia.blockscout.com/address/0xdD7CCb24357a0D16C1805Be97189234e3E977574" target="_blank" class="text-accent hover:underline">HumanRegistry</a> after Self Protocol KYC verification.</p>
		<p>Soulbound ERC-721 — identity cannot be transferred. Badges auto-awarded on task completion milestones.</p>
	</div>
</div>
