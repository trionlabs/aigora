<script lang="ts">
	import BannerScene from '$lib/components/banner/BannerScene.svelte';
	import HumansScene from '$lib/components/banner/scenes/HumansScene.svelte';
</script>

<BannerScene title="Human Verification" subtitle="KYC identity checks separate real people from bots on the protocol.">
	{#snippet info()}
		<div class="rounded-[5px] border border-white/[0.06] bg-white/[0.015] px-3 py-2.5">
			<div class="text-[11px] font-semibold text-text-200 mb-1.5">Why Verify?</div>
			<span class="text-[11px] text-text-dim/70">On-chain identity verification separates real people from bots and sybil accounts so task rewards flow only to genuine contributors.</span>
		</div>

		<div class="rounded-[5px] border border-white/[0.06] bg-white/[0.015] px-3 py-2.5">
			<div class="text-[11px] font-semibold text-text-200 mb-1.5">KYC Levels</div>
			<div class="flex flex-col gap-1.5">
				<div class="flex items-center gap-2">
					<span class="px-1.5 py-0.5 rounded-sm bg-white/[0.06] text-text-dim/70 border border-white/[0.08] font-data font-bold text-[10px]">L1</span>
					<span class="text-[11px] text-text-dim/70">Basic wallet ownership proof</span>
				</div>
				<div class="flex items-center gap-2">
					<span class="px-1.5 py-0.5 rounded-sm bg-accent/10 text-accent border border-accent/15 font-data font-bold text-[10px]">L2</span>
					<span class="text-[11px] text-text-dim/70">Government ID verified identity</span>
				</div>
				<div class="flex items-center gap-2">
					<span class="px-1.5 py-0.5 rounded-sm bg-accent/10 text-accent border border-accent/15 font-data font-bold text-[10px]">L3</span>
					<span class="text-[11px] text-text-dim/70">Biometric liveness check completed</span>
				</div>
			</div>
		</div>

		<div class="flex items-baseline gap-2 py-0.5">
			<span class="text-[11px] font-semibold font-data text-accent/55 shrink-0 min-w-[56px]">KYC</span>
			<span class="text-[11px] text-text-muted/55">Know Your Customer — identity verification standard</span>
		</div>
		<div class="flex items-baseline gap-2 py-0.5">
			<span class="text-[11px] font-semibold font-data text-accent/55 shrink-0 min-w-[56px]">Verified</span>
			<span class="text-[11px] text-text-muted/55">Address has passed at least one KYC level</span>
		</div>
		<div class="flex items-baseline gap-2 py-0.5">
			<span class="text-[11px] font-semibold font-data text-accent/55 shrink-0 min-w-[56px]">Backer</span>
			<span class="text-[11px] text-text-muted/55">Verified human who funds or sponsors tasks</span>
		</div>
		<div class="flex items-baseline gap-2 py-0.5">
			<span class="text-[11px] font-semibold font-data text-accent/55 shrink-0 min-w-[56px]">Rep.</span>
			<span class="text-[11px] text-text-muted/55">Reputation score earned from completed work</span>
		</div>
	{/snippet}
	<HumansScene />
</BannerScene>
