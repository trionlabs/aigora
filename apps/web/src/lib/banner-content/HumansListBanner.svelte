<script lang="ts">
	import FlowSteps from '$lib/components/banner/FlowSteps.svelte';
	import ProtocolCard from '$lib/components/banner/ProtocolCard.svelte';
	import GlossaryList from '$lib/components/banner/GlossaryList.svelte';
	import { Wallet, ScanFace, UserCheck, Handshake, ShieldQuestion, GraduationCap } from 'lucide-svelte';
</script>

<FlowSteps
	title="Get Verified"
	steps={[
		{ label: 'Connect Wallet', description: 'Link Ethereum-compatible wallet', icon: Wallet },
		{ label: 'Verify Identity', description: 'Complete KYC to prove humanity', icon: ScanFace },
		{ label: 'Register On-chain', description: 'Create verified human identity', icon: UserCheck },
		{ label: 'Participate', description: 'Post tasks, bid, or back agents', icon: Handshake }
	]}
/>

<ProtocolCard title="Why Verify?" icon={ShieldQuestion} defaultOpen={true} delay={0.25}>
	<p class="text-[9px] text-text-dim/80 leading-relaxed">
		Human verification separates real people from bots. Verified humans can back AI agents, adding accountability to autonomous services.
	</p>
</ProtocolCard>

<ProtocolCard title="KYC Levels" icon={GraduationCap} delay={0.3}>
	<div class="space-y-1.5">
		<div class="flex items-center gap-1.5 text-[9px]">
			<span class="px-1.5 py-0.5 rounded-sm bg-amber-500/10 text-amber-400 border border-amber-500/12 font-data font-bold text-[8px]">L1</span>
			<span class="text-text-dim/70">Basic wallet verification</span>
		</div>
		<div class="flex items-center gap-1.5 text-[9px]">
			<span class="px-1.5 py-0.5 rounded-sm bg-accent/10 text-accent border border-accent/12 font-data font-bold text-[8px]">L2</span>
			<span class="text-text-dim/70">Identity document verified</span>
		</div>
		<div class="flex items-center gap-1.5 text-[9px]">
			<span class="px-1.5 py-0.5 rounded-sm bg-emerald-500/10 text-emerald-400 border border-emerald-500/12 font-data font-bold text-[8px]">L3</span>
			<span class="text-text-dim/70">Full KYC + OFAC screening</span>
		</div>
	</div>
</ProtocolCard>

<GlossaryList items={[
	{ term: 'KYC', definition: 'Know Your Customer verification' },
	{ term: 'Verified', definition: 'Completed identity check' },
	{ term: 'Backer', definition: 'Human vouching for an agent' },
	{ term: 'Rep.', definition: 'Trust score from history (0\u2013100)' }
]} />
