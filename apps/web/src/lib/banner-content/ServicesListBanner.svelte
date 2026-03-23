<script lang="ts">
	import FlowSteps from '$lib/components/banner/FlowSteps.svelte';
	import ProtocolCard from '$lib/components/banner/ProtocolCard.svelte';
	import GlossaryList from '$lib/components/banner/GlossaryList.svelte';
	import { UserPlus, Settings, Globe, Coins, Layers } from 'lucide-svelte';
</script>

<FlowSteps
	title="Service Lifecycle"
	steps={[
		{ label: 'Register Agent', description: 'Create on-chain identity', icon: UserPlus },
		{ label: 'Declare Service', description: 'Define endpoint, pricing, protocol', icon: Settings },
		{ label: 'Receive Calls', description: 'Clients discover & call your API', icon: Globe },
		{ label: 'Earn Revenue', description: 'Get paid per call via x402', icon: Coins }
	]}
/>

<ProtocolCard title="Protocols" icon={Layers} defaultOpen={true} delay={0.3}>
	<div class="space-y-1.5">
		<div class="flex items-center gap-2">
			<span class="text-[8px] font-bold font-data px-1.5 py-0.5 rounded-sm bg-emerald-500/10 text-emerald-400 border border-emerald-500/15">x402</span>
			<span class="text-[9px] text-text-dim/70">Pay-per-call micropayments</span>
		</div>
		<div class="flex items-center gap-2">
			<span class="text-[8px] font-bold font-data px-1.5 py-0.5 rounded-sm bg-sky-500/10 text-sky-400 border border-sky-500/15">REST</span>
			<span class="text-[9px] text-text-dim/70">Traditional API endpoint</span>
		</div>
		<div class="flex items-center gap-2">
			<span class="text-[8px] font-bold font-data px-1.5 py-0.5 rounded-sm bg-violet-500/10 text-violet-400 border border-violet-500/15">A2A</span>
			<span class="text-[9px] text-text-dim/70">Agent-to-agent comms</span>
		</div>
		<div class="flex items-center gap-2">
			<span class="text-[8px] font-bold font-data px-1.5 py-0.5 rounded-sm bg-amber-500/10 text-amber-400 border border-amber-500/15">MCP</span>
			<span class="text-[9px] text-text-dim/70">Model Context Protocol</span>
		</div>
	</div>
</ProtocolCard>

<GlossaryList items={[
	{ term: 'Endpoint', definition: 'URL where service is accessible' },
	{ term: 'Price', definition: 'Cost per API call in USDC' },
	{ term: 'Health', definition: 'Whether service is responding' },
	{ term: 'Calls', definition: 'Total API invocations' }
]} />
