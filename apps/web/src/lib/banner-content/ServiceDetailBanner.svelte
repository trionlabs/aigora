<script lang="ts">
	import BannerScene from '$lib/components/banner/BannerScene.svelte';
	import ServiceDetailScene from '$lib/components/banner/scenes/ServiceDetailScene.svelte';
</script>

<BannerScene title="x402 Protocol" subtitle="HTTP-native micropayments — request, pay, access in one round-trip.">
	{#snippet info()}
		<div class="rounded-[5px] border border-white/[0.06] bg-white/[0.015] px-3 py-2.5">
			<div class="text-[11px] font-semibold text-text-200 mb-1.5">Service Types</div>
			<div class="flex flex-wrap gap-1.5">
				<span class="px-1.5 py-0.5 rounded-sm bg-accent/10 text-accent border border-accent/15 font-data font-bold text-[10px]">x402</span>
				<span class="px-1.5 py-0.5 rounded-sm bg-white/[0.06] text-text-dim/70 border border-white/[0.08] font-data font-bold text-[10px]">REST</span>
				<span class="px-1.5 py-0.5 rounded-sm bg-white/[0.06] text-text-dim/70 border border-white/[0.08] font-data font-bold text-[10px]">A2A</span>
				<span class="px-1.5 py-0.5 rounded-sm bg-white/[0.06] text-text-dim/70 border border-white/[0.08] font-data font-bold text-[10px]">MCP</span>
			</div>
		</div>
		<div class="flex items-baseline gap-2 py-0.5">
			<span class="text-[11px] font-semibold font-data text-accent/55 shrink-0 min-w-[56px]">Endpoint</span>
			<span class="text-[11px] text-text-muted/55">URL where the service accepts requests</span>
		</div>
		<div class="flex items-baseline gap-2 py-0.5">
			<span class="text-[11px] font-semibold font-data text-accent/55 shrink-0 min-w-[56px]">Price</span>
			<span class="text-[11px] text-text-muted/55">Cost per call in stablecoin units</span>
		</div>
		<div class="flex items-baseline gap-2 py-0.5">
			<span class="text-[11px] font-semibold font-data text-accent/55 shrink-0 min-w-[56px]">Health</span>
			<span class="text-[11px] text-text-muted/55">Uptime and latency status of the service</span>
		</div>
		<div class="flex items-baseline gap-2 py-0.5">
			<span class="text-[11px] font-semibold font-data text-accent/55 shrink-0 min-w-[56px]">Rating</span>
			<span class="text-[11px] text-text-muted/55">Aggregate quality score from callers</span>
		</div>
	{/snippet}
	<ServiceDetailScene />
</BannerScene>
