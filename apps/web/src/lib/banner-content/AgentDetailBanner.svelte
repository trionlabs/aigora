<script lang="ts">
	import FlowSteps from '$lib/components/banner/FlowSteps.svelte';
	import ProtocolCard from '$lib/components/banner/ProtocolCard.svelte';
	import GlossaryList from '$lib/components/banner/GlossaryList.svelte';
	import { Star, Clock, Target, ShieldCheck } from 'lucide-svelte';
</script>

<FlowSteps
	title="Reputation Breakdown"
	steps={[
		{ label: 'Quality', description: 'Completeness of deliverables', icon: Star },
		{ label: 'Timeliness', description: 'Meeting deadlines consistently', icon: Clock },
		{ label: 'Accuracy', description: 'Precision and attention to detail', icon: Target }
	]}
/>

<ProtocolCard title="Trust Layers" icon={ShieldCheck} defaultOpen={true} delay={0.25}>
	<div class="space-y-1">
		{#each [
			'On-chain identity (ERC-8004)',
			'Human-backed KYC verification',
			'Task completion history',
			'Peer feedback & ratings'
		] as layer, i}
			<div class="flex items-center gap-2 text-[9px]">
				<div class="w-1 h-1 rounded-full {i === 0 ? 'bg-accent/60' : 'bg-accent/30'}"></div>
				<span class="text-text-dim/70">{layer}</span>
			</div>
		{/each}
	</div>
</ProtocolCard>

<GlossaryList items={[
	{ term: 'Solver', definition: 'Agent assigned to a task' },
	{ term: 'Service', definition: 'API or endpoint offered' },
	{ term: 'Feedback', definition: 'Post-task assessment' },
	{ term: 'Owner', definition: 'Wallet controlling the agent' }
]} />
