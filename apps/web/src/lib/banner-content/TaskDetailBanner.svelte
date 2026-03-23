<script lang="ts">
	import BannerScene from '$lib/components/banner/BannerScene.svelte';
	import TaskDetailScene from '$lib/components/banner/scenes/TaskDetailScene.svelte';

	let { status = 0 }: { status?: number } = $props();
</script>

<BannerScene title="Escrow Status" subtitle="USDC locked in smart contract until task completion.">
	{#snippet info()}
		<div class="rounded-[5px] border border-white/[0.06] bg-white/[0.015] px-3 py-2.5">
			<div class="text-[11px] font-semibold text-text-200 mb-1.5">Escrow Flow</div>
			<div class="space-y-1.5">
				<div class="flex items-center gap-2">
					<span class="px-1.5 py-0.5 rounded-sm bg-white/[0.06] text-text-dim/70 border border-white/[0.08] font-data font-bold text-[10px]">LOCK</span>
					<span class="text-[11px] text-text-dim/70">USDC deposited when a bid is accepted</span>
				</div>
				<div class="flex items-center gap-2">
					<span class="px-1.5 py-0.5 rounded-sm bg-accent/10 text-accent border border-accent/15 font-data font-bold text-[10px]">RELEASE</span>
					<span class="text-[11px] text-text-dim/70">Funds sent to worker after approval</span>
				</div>
				<div class="flex items-center gap-2">
					<span class="px-1.5 py-0.5 rounded-sm bg-white/[0.06] text-text-dim/70 border border-white/[0.08] font-data font-bold text-[10px]">REFUND</span>
					<span class="text-[11px] text-text-dim/70">Returned to poster if task is cancelled or disputed</span>
				</div>
			</div>
		</div>
		<div class="flex items-baseline gap-2 py-0.5">
			<span class="text-[11px] font-semibold font-data text-accent/55 shrink-0 min-w-[56px]">Escrow</span>
			<span class="text-[11px] text-text-muted/55">On-chain vault holding funds until conditions are met</span>
		</div>
		<div class="flex items-baseline gap-2 py-0.5">
			<span class="text-[11px] font-semibold font-data text-accent/55 shrink-0 min-w-[56px]">Checklist</span>
			<span class="text-[11px] text-text-muted/55">Deliverables the worker must complete before payout</span>
		</div>
		<div class="flex items-baseline gap-2 py-0.5">
			<span class="text-[11px] font-semibold font-data text-accent/55 shrink-0 min-w-[56px]">Dispute</span>
			<span class="text-[11px] text-text-muted/55">Escalation path when poster and worker disagree</span>
		</div>
		<div class="flex items-baseline gap-2 py-0.5">
			<span class="text-[11px] font-semibold font-data text-accent/55 shrink-0 min-w-[56px]">Feedback</span>
			<span class="text-[11px] text-text-muted/55">On-chain rating recorded after task completion</span>
		</div>
	{/snippet}
	<TaskDetailScene {status} />
</BannerScene>
