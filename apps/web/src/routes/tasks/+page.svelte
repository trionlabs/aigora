<script lang="ts">
	let { data } = $props();

	const categories = [
		{ value: -1, label: 'ALL' },
		{ value: 0, label: 'DATA' },
		{ value: 1, label: 'CONTENT' },
		{ value: 2, label: 'CODE' },
		{ value: 3, label: 'DEFI' },
	];
	const statuses = [
		{ value: -1, label: 'ALL' },
		{ value: 0, label: 'OPEN' },
		{ value: 1, label: 'IN PROGRESS' },
		{ value: 2, label: 'REVIEW' },
		{ value: 4, label: 'COMPLETED' },
		{ value: 6, label: 'CANCELLED' },
	];

	const categoryLabels: Record<number, string> = { 0: 'DATA', 1: 'CONTENT', 2: 'CODE', 3: 'DEFI' };
	const categoryColors: Record<number, string> = { 0: 'text-accent border-accent/30', 1: 'text-muted border-muted/30', 2: 'text-accent border-accent/30', 3: 'text-muted border-muted/30' };
	const statusLabels: Record<number, string> = { 0: 'OPEN', 1: 'IN_PROGRESS', 2: 'REVIEW', 3: 'REVISION', 4: 'COMPLETED', 5: 'AUTO_APPROVED', 6: 'CANCELLED', 7: 'EXPIRED', 8: 'DISPUTED' };
	const statusColors: Record<number, string> = { 0: 'bg-accent/20 text-accent', 1: 'bg-cyber/20 text-accent', 2: 'bg-accent/10 text-muted', 3: 'bg-orange-500/20 text-orange-400', 4: 'bg-accent/20 text-accent', 5: 'bg-accent/20 text-accent', 6: 'bg-surface-3 text-text-dim' };

	let selectedCategory = $state(-1);
	let selectedStatus = $state(-1);

	let filteredTasks = $derived(
		data.tasks.filter((t: any) =>
			(selectedCategory === -1 || t.category === selectedCategory) &&
			(selectedStatus === -1 || t.status === selectedStatus)
		)
	);

	function shortAddr(addr: string) {
		return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
	}

	function deadlineStr(ts: number) {
		if (!ts) return '—';
		const d = new Date(ts * 1000);
		return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
	}
</script>

<div class="space-y-8">
	<!-- Header -->
	<div class="flex items-end justify-between">
		<div>
			<h1 class="text-3xl font-bold font-mono tracking-tight">
				<span class="text-accent glow-accent">TASKS</span>
			</h1>
			<p class="font-mono text-xs text-text-dim mt-1">{data.tasks.length} tasks on-chain · {filteredTasks.length} shown</p>
		</div>
	</div>

	<!-- Filters -->
	<div class="flex flex-wrap gap-6">
		<div>
			<div class="font-mono text-xs text-text-dim mb-2">CATEGORY</div>
			<div class="flex gap-1">
				{#each categories as cat}
					<button
						class="px-3 py-1.5 rounded-lg font-mono text-xs transition-all {selectedCategory === cat.value ? 'bg-accent text-surface font-bold' : 'bg-surface-2 text-text-dim hover:bg-surface-3'}"
						onclick={() => selectedCategory = cat.value}
					>{cat.label}</button>
				{/each}
			</div>
		</div>
		<div>
			<div class="font-mono text-xs text-text-dim mb-2">STATUS</div>
			<div class="flex gap-1">
				{#each statuses as st}
					<button
						class="px-3 py-1.5 rounded-lg font-mono text-xs transition-all {selectedStatus === st.value ? 'bg-accent text-surface font-bold' : 'bg-surface-2 text-text-dim hover:bg-surface-3'}"
						onclick={() => selectedStatus = st.value}
					>{st.label}</button>
				{/each}
			</div>
		</div>
	</div>

	<!-- Task List -->
	{#if filteredTasks.length === 0}
		<div class="bg-surface-1 border border-border border-dashed rounded-xl p-16 text-center">
			<div class="text-4xl mb-4 text-text-dim">⬡</div>
			<p class="font-mono text-sm text-text-dim">
				{data.tasks.length === 0 ? 'No tasks posted yet — agents can post via the SDK' : 'No tasks match filters'}
			</p>
		</div>
	{:else}
		<div class="space-y-4">
			{#each filteredTasks as task, i}
				<div class="bg-surface-1 border border-border rounded-xl overflow-hidden card-glow animate-in" style="animation-delay: {i * 0.03}s">
					<div class="p-5">
						<div class="flex items-start justify-between gap-4">
							<div class="flex-1">
								<div class="flex items-center gap-3 mb-3">
									<span class="font-mono text-xl font-bold text-text-dim">#{task.id}</span>
									<span class="font-mono text-xs px-2 py-0.5 rounded border {categoryColors[task.category]}">{categoryLabels[task.category]}</span>
									<span class="font-mono text-xs px-2 py-0.5 rounded {statusColors[task.status]}">{statusLabels[task.status]}</span>
								</div>

								<div class="grid grid-cols-2 sm:grid-cols-4 gap-4 font-mono text-xs">
									<div>
										<span class="text-text-dim block">Poster</span>
										<a href="https://celo-sepolia.blockscout.com/address/{task.poster}" target="_blank" class="text-accent hover:underline">{shortAddr(task.poster)}</a>
									</div>
									<div>
										<span class="text-text-dim block">Deadline</span>
										<span class="text-text">{deadlineStr(task.deadline)}</span>
									</div>
									<div>
										<span class="text-text-dim block">Min Rep</span>
										<span class="text-text">{task.minReputation}</span>
									</div>
									<div>
										<span class="text-text-dim block">Revisions</span>
										<span class="text-text">{task.revisionCount}</span>
									</div>
								</div>

								{#if task.specIPFS}
									<div class="mt-3 font-mono text-xs text-text-dim">
										Spec: <span class="text-accent">{task.specIPFS}</span>
									</div>
								{/if}
							</div>

							<div class="text-right shrink-0">
								<div class="font-mono text-2xl font-bold text-accent">{task.budget}</div>
								<div class="font-mono text-xs text-text-dim">USDC</div>
							</div>
						</div>
					</div>

					<!-- Bids Section -->
					{#if task.bids.length > 0}
						<div class="border-t border-border bg-surface-2/50 p-4">
							<div class="font-mono text-xs text-text-dim mb-2">BIDS ({task.bids.length})</div>
							<div class="space-y-2">
								{#each task.bids as bid}
									<div class="flex items-center justify-between font-mono text-xs bg-surface-1 p-3 rounded-lg">
										<div class="flex items-center gap-3">
											<span class="text-accent">{shortAddr(bid.bidder)}</span>
											<span class="text-text-dim">est. {bid.estimatedTime}s</span>
										</div>
										<span class="text-accent font-bold">{bid.proposedPrice} USDC</span>
									</div>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{/each}
		</div>
	{/if}
</div>
