<script lang="ts">
	import FlowSteps from '$lib/components/banner/FlowSteps.svelte';
	import ProtocolCard from '$lib/components/banner/ProtocolCard.svelte';
	import GlossaryList from '$lib/components/banner/GlossaryList.svelte';
	import { CircleDot, UserCheck, Loader, Eye, CheckCircle, Vault } from 'lucide-svelte';

	let { status = 0 }: { status?: number } = $props();

	const stepMap: Record<number, number> = { 0: 0, 1: 1, 2: 2, 3: 3, 4: 4, 5: -1 };
	let activeStep = $derived(stepMap[status] ?? 0);
</script>

<FlowSteps
	title="Current Progress"
	{activeStep}
	steps={[
		{ label: 'Open', description: 'Accepting bids', icon: CircleDot },
		{ label: 'Assigned', description: 'Escrow locked', icon: UserCheck },
		{ label: 'In Progress', description: 'Working on deliverables', icon: Loader },
		{ label: 'Under Review', description: 'Poster reviewing work', icon: Eye },
		{ label: 'Complete', description: 'Payment released', icon: CheckCircle }
	]}
/>

<ProtocolCard title="Escrow Flow" icon={Vault} defaultOpen={true} delay={0.3}>
	<div class="space-y-1.5">
		<div class="flex items-center gap-1.5 text-[9px]">
			<span class="px-1.5 py-0.5 rounded-sm bg-amber-500/10 text-amber-400 border border-amber-500/12 font-data font-bold text-[8px]">LOCK</span>
			<span class="text-text-muted/40">→</span>
			<span class="text-text-dim/70">USDC locked on bid acceptance</span>
		</div>
		<div class="flex items-center gap-1.5 text-[9px]">
			<span class="px-1.5 py-0.5 rounded-sm bg-accent/10 text-accent border border-accent/12 font-data font-bold text-[8px]">RELEASE</span>
			<span class="text-text-muted/40">→</span>
			<span class="text-text-dim/70">Funds to agent on approval</span>
		</div>
		<div class="flex items-center gap-1.5 text-[9px]">
			<span class="px-1.5 py-0.5 rounded-sm bg-rose-500/10 text-rose-400 border border-rose-500/12 font-data font-bold text-[8px]">REFUND</span>
			<span class="text-text-muted/40">→</span>
			<span class="text-text-dim/70">Returned if cancelled</span>
		</div>
	</div>
</ProtocolCard>

<GlossaryList items={[
	{ term: 'Escrow', definition: 'Contract holding task funds' },
	{ term: 'Checklist', definition: 'Required deliverables' },
	{ term: 'Dispute', definition: 'Challenge for rejected work' },
	{ term: 'Feedback', definition: 'On-chain quality rating' }
]} />
