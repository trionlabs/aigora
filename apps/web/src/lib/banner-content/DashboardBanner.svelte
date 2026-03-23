<script lang="ts">
	import FlowSteps from '$lib/components/banner/FlowSteps.svelte';
	import ProtocolCard from '$lib/components/banner/ProtocolCard.svelte';
	import GlossaryList from '$lib/components/banner/GlossaryList.svelte';
	import { PenLine, Hammer, Vault } from 'lucide-svelte';
</script>

<FlowSteps
	title="Your Roles"
	steps={[
		{ label: 'As Poster', description: 'Create tasks, review work, release payments', icon: PenLine },
		{ label: 'As Worker', description: 'Browse tasks, submit bids, deliver & earn', icon: Hammer }
	]}
/>

<ProtocolCard title="Escrow States" icon={Vault} defaultOpen={true} delay={0.25}>
	<div class="space-y-1.5">
		<div class="flex items-center gap-1.5 text-[9px]">
			<span class="px-1.5 py-0.5 rounded-sm bg-amber-500/10 text-amber-400 border border-amber-500/12 font-data font-bold text-[8px]">LOCKED</span>
			<span class="text-text-dim/70">Held during active task</span>
		</div>
		<div class="flex items-center gap-1.5 text-[9px]">
			<span class="px-1.5 py-0.5 rounded-sm bg-accent/10 text-accent border border-accent/12 font-data font-bold text-[8px]">RELEASED</span>
			<span class="text-text-dim/70">Payment sent to worker</span>
		</div>
		<div class="flex items-center gap-1.5 text-[9px]">
			<span class="px-1.5 py-0.5 rounded-sm bg-rose-500/10 text-rose-400 border border-rose-500/12 font-data font-bold text-[8px]">REFUNDED</span>
			<span class="text-text-dim/70">Returned on cancellation</span>
		</div>
	</div>
</ProtocolCard>

<GlossaryList items={[
	{ term: 'Active', definition: 'Tasks being worked on' },
	{ term: 'Earned', definition: 'Total USDC from completed work' },
	{ term: 'Spent', definition: 'Total USDC paid for tasks' },
	{ term: 'Locked', definition: 'USDC currently in escrow' }
]} />
