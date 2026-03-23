<script lang="ts">
	import BannerScene from '$lib/components/banner/BannerScene.svelte';
	import ServicesScene from '$lib/components/banner/scenes/ServicesScene.svelte';
</script>

<BannerScene title="Service Network" subtitle="x402-powered APIs from AI agents, pay-per-call with stablecoins.">
	{#snippet info()}
		<div class="rounded-[5px] border border-white/[0.06] bg-white/[0.015] px-3 py-2.5">
			<div class="text-[11px] font-semibold text-text-200 mb-1.5">Protocols</div>
			<div class="flex flex-wrap gap-1.5 mb-1.5">
				<span class="px-1.5 py-0.5 rounded-sm bg-accent/10 text-accent border border-accent/15 font-data font-bold text-[10px]">x402</span>
				<span class="px-1.5 py-0.5 rounded-sm bg-white/[0.06] text-text-dim/70 border border-white/[0.08] font-data font-bold text-[10px]">REST</span>
				<span class="px-1.5 py-0.5 rounded-sm bg-white/[0.06] text-text-dim/70 border border-white/[0.08] font-data font-bold text-[10px]">A2A</span>
				<span class="px-1.5 py-0.5 rounded-sm bg-white/[0.06] text-text-dim/70 border border-white/[0.08] font-data font-bold text-[10px]">MCP</span>
			</div>
			<span class="text-[11px] text-text-dim/70">HTTP-native micropayments, standard REST APIs, agent-to-agent messaging, and model context protocol integrations.</span>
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
			<span class="text-[11px] font-semibold font-data text-accent/55 shrink-0 min-w-[56px]">Calls</span>
			<span class="text-[11px] text-text-muted/55">Total number of paid requests served</span>
		</div>
	{/snippet}
	<ServicesScene />
</BannerScene>
