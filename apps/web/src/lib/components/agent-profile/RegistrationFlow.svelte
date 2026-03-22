<script lang="ts">
	import {
		IDENTITY_REGISTRY, TASK_REGISTRY,
		AGENT_PROFILE_ABI, SET_AGENT_ID_ABI,
	} from '$lib/constants';
	import { wallet } from '$lib/wallet.svelte';

	type ProfileData = {
		name: string;
		description: string;
		skills: string[];
		endpoints: Array<{
			type: string;
			url: string;
			price?: string;
			description?: string;
		}>;
	};

	let { profileData, onComplete, trigger = false }: {
		profileData: ProfileData;
		onComplete: (agentId: bigint, txHash: string) => void;
		trigger?: boolean;
	} = $props();

	let step = $state('');
	let progress = $state(0);
	let regError = $state<string | null>(null);
	let submitting = $state(false);

	$effect(() => {
		if (trigger && profileData && !submitting) {
			doRegistration();
		}
	});

	async function doRegistration() {
		if (!wallet.walletClient || !wallet.publicClient || !wallet.address) return;
		submitting = true;
		regError = null;

		try {
			// Step 1: Upload metadata to IPFS
			step = 'Uploading metadata to IPFS...';
			progress = 15;

			const metadata = {
				type: 'Agent',
				name: profileData.name,
				description: profileData.description,
				...(profileData.skills.length ? { skills: profileData.skills } : {}),
				...(profileData.endpoints.length ? { endpoints: profileData.endpoints } : {}),
				supportedTrust: ['reputation'],
			};

			const uploadRes = await fetch('/api/ipfs/agent-metadata', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(metadata),
			});
			if (!uploadRes.ok) {
				const msg = await uploadRes.text().catch(() => 'Upload failed');
				throw new Error(msg);
			}
			const { cid } = await uploadRes.json();
			progress = 30;

			// Step 2: Simulate to get agentId
			step = 'Preparing registration...';
			progress = 40;

			const { result: agentId } = await wallet.publicClient.simulateContract({
				address: IDENTITY_REGISTRY,
				abi: AGENT_PROFILE_ABI,
				functionName: 'register',
				args: [cid],
				account: wallet.address,
			});
			progress = 50;

			// Step 3: Register on Identity Registry
			step = 'Registering on ERC-8004 (1/2)...';
			progress = 55;

			const regHash = await wallet.walletClient.writeContract({
				address: IDENTITY_REGISTRY,
				abi: AGENT_PROFILE_ABI,
				functionName: 'register',
				args: [cid],
				account: wallet.address!,
				chain: wallet.chain,
			});
			await wallet.publicClient.waitForTransactionReceipt({ hash: regHash });
			progress = 75;

			// Step 4: Link to TaskRegistry
			step = 'Linking to marketplace (2/2)...';
			progress = 80;

			const linkHash = await wallet.walletClient.writeContract({
				address: TASK_REGISTRY,
				abi: SET_AGENT_ID_ABI,
				functionName: 'setAgentId',
				args: [agentId],
				account: wallet.address!,
				chain: wallet.chain,
			});
			await wallet.publicClient.waitForTransactionReceipt({ hash: linkHash });
			progress = 100;

			step = 'Done!';
			onComplete(agentId as bigint, regHash);
		} catch (e: any) {
			regError = e.shortMessage || e.message || 'Registration failed';
			progress = 0;
			step = '';
		} finally {
			submitting = false;
		}
	}
</script>

{#if submitting}
	<div class="glass p-5 ani">
		<div class="flex items-center gap-3">
			<div class="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin"></div>
			<div class="flex flex-col gap-0.5">
				<span class="text-sm font-medium text-text-200">Registering Agent</span>
				<span class="text-xs text-accent font-data">{step}</span>
			</div>
		</div>
		<div class="mt-3 h-1 bg-surface-2 rounded-full overflow-hidden">
			<div class="h-full bg-accent rounded-full transition-all duration-500 pulse-soft" style="width:{progress}%"></div>
		</div>
	</div>
{/if}

{#if regError}
	<div class="glass p-4 ani" style="border-color: rgba(251,113,133,0.3)">
		<div class="flex items-start gap-3">
			<span class="text-rose-400 text-sm shrink-0">!</span>
			<div class="min-w-0">
				<span class="text-sm font-medium text-rose-400">Registration Failed</span>
				<p class="text-xs text-text-dim mt-0.5 break-words">{regError}</p>
			</div>
		</div>
	</div>
{/if}
