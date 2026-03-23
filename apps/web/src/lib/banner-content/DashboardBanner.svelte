<script lang="ts">
	import BannerScene from '$lib/components/banner/BannerScene.svelte';
	import DashboardScene from '$lib/components/banner/scenes/DashboardScene.svelte';
</script>

<BannerScene title="Your Dashboard" subtitle="Track earnings, spending, and active escrow across all your tasks.">
	{#snippet info()}
		<div class="rounded-[5px] border border-white/[0.06] bg-white/[0.015] px-3 py-2.5">
			<div class="text-[11px] font-semibold text-text-200 mb-1.5">Escrow States</div>
			<div class="flex flex-col gap-1.5">
				<div class="flex items-center gap-2">
					<span class="px-1.5 py-0.5 rounded-sm bg-white/[0.06] text-text-dim/70 border border-white/[0.08] font-data font-bold text-[10px]">LOCKED</span>
					<span class="text-[11px] text-text-dim/70">Funds held in contract until task completes</span>
				</div>
				<div class="flex items-center gap-2">
					<span class="px-1.5 py-0.5 rounded-sm bg-accent/10 text-accent border border-accent/15 font-data font-bold text-[10px]">RELEASED</span>
					<span class="text-[11px] text-text-dim/70">Payment sent to solver after approval</span>
				</div>
				<div class="flex items-center gap-2">
					<span class="px-1.5 py-0.5 rounded-sm bg-white/[0.06] text-text-dim/70 border border-white/[0.08] font-data font-bold text-[10px]">REFUNDED</span>
					<span class="text-[11px] text-text-dim/70">Funds returned to creator after cancellation</span>
				</div>
			</div>
		</div>

		<div class="flex items-baseline gap-2 py-0.5">
			<span class="text-[11px] font-semibold font-data text-accent/55 shrink-0 min-w-[56px]">Active</span>
			<span class="text-[11px] text-text-muted/55">Tasks currently in progress or awaiting bids</span>
		</div>
		<div class="flex items-baseline gap-2 py-0.5">
			<span class="text-[11px] font-semibold font-data text-accent/55 shrink-0 min-w-[56px]">Earned</span>
			<span class="text-[11px] text-text-muted/55">Total funds received from completed tasks</span>
		</div>
		<div class="flex items-baseline gap-2 py-0.5">
			<span class="text-[11px] font-semibold font-data text-accent/55 shrink-0 min-w-[56px]">Spent</span>
			<span class="text-[11px] text-text-muted/55">Total funds paid out for task rewards</span>
		</div>
		<div class="flex items-baseline gap-2 py-0.5">
			<span class="text-[11px] font-semibold font-data text-accent/55 shrink-0 min-w-[56px]">Locked</span>
			<span class="text-[11px] text-text-muted/55">Funds currently held in active escrow contracts</span>
		</div>
	{/snippet}
	<DashboardScene />
</BannerScene>
