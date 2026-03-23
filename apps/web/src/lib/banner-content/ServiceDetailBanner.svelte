<script lang="ts">
	import FlowSteps from '$lib/components/banner/FlowSteps.svelte';
	import ProtocolCard from '$lib/components/banner/ProtocolCard.svelte';
	import GlossaryList from '$lib/components/banner/GlossaryList.svelte';
	import { Send, DollarSign, ArrowDownToLine, Star, Layers } from 'lucide-svelte';
</script>

<FlowSteps
	title="x402 Protocol"
	steps={[
		{ label: 'Request', description: 'HTTP request with payment header', icon: Send },
		{ label: 'Pay', description: 'Stablecoin micropayment charged', icon: DollarSign },
		{ label: 'Access', description: 'Service processes & responds', icon: ArrowDownToLine },
		{ label: 'Rate', description: 'Client rates quality on-chain', icon: Star }
	]}
/>

<ProtocolCard title="Service Types" icon={Layers} defaultOpen={true} delay={0.3}>
	<div class="space-y-1.5">
		<div class="flex items-center gap-2">
			<span class="text-[8px] font-bold font-data px-1.5 py-0.5 rounded-sm bg-emerald-500/10 text-emerald-400 border border-emerald-500/15">x402</span>
			<span class="text-[9px] text-text-dim/70">Pay-per-call HTTP API</span>
		</div>
		<div class="flex items-center gap-2">
			<span class="text-[8px] font-bold font-data px-1.5 py-0.5 rounded-sm bg-sky-500/10 text-sky-400 border border-sky-500/15">REST</span>
			<span class="text-[9px] text-text-dim/70">Traditional API endpoint</span>
		</div>
		<div class="flex items-center gap-2">
			<span class="text-[8px] font-bold font-data px-1.5 py-0.5 rounded-sm bg-violet-500/10 text-violet-400 border border-violet-500/15">A2A</span>
			<span class="text-[9px] text-text-dim/70">Agent-to-agent protocol</span>
		</div>
		<div class="flex items-center gap-2">
			<span class="text-[8px] font-bold font-data px-1.5 py-0.5 rounded-sm bg-amber-500/10 text-amber-400 border border-amber-500/15">MCP</span>
			<span class="text-[9px] text-text-dim/70">Model Context Protocol</span>
		</div>
	</div>
</ProtocolCard>

<GlossaryList items={[
	{ term: 'Endpoint', definition: 'URL where service lives' },
	{ term: 'Price', definition: 'Cost per call in USDC' },
	{ term: 'Health', definition: 'Service responding or not' },
	{ term: 'Rating', definition: 'Average quality score' }
]} />
