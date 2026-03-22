<script lang="ts">
	import {
		IDENTITY_REGISTRY, TASK_REGISTRY,
		AGENT_PROFILE_ABI, SET_AGENT_ID_ABI, TASK_REGISTRY_ABI,
	} from '$lib/constants';

	type Wallet = {
		publicClient: any; walletClient: any;
		address: `0x${string}` | null; chain: any; isConnected: boolean;
	};

	let { wallet, onRegistered = () => {} }: { wallet: Wallet; onRegistered?: () => void } = $props();

	let status = $state<'idle' | 'checking' | 'registered' | 'not-registered' | 'error'>('idle');
	let registering = $state(false);
	let step = $state(''), error = $state<string | null>(null);

	$effect(() => {
		if (!wallet.isConnected || !wallet.publicClient || !wallet.address) {
			status = 'idle';
			return;
		}
		checkRegistration();
	});

	async function checkRegistration() {
		if (status === 'checking') return;
		status = 'checking';
		error = null;
		try {
			const has = await wallet.publicClient.readContract({
				address: TASK_REGISTRY,
				abi: TASK_REGISTRY_ABI,
				functionName: 'hasAgentId',
				args: [wallet.address!],
			});
			status = has ? 'registered' : 'not-registered';
			if (has) onRegistered();
		} catch (e: any) {
			console.error('Registration check failed:', e);
			error = e.shortMessage || e.message || 'Failed to check registration status';
			status = 'error';
		}
	}

	async function register() {
		if (!wallet.walletClient || !wallet.publicClient || !wallet.address) return;
		registering = true;
		error = null;
		try {
			step = 'Simulating registration...';
			const { result: agentId } = await wallet.publicClient.simulateContract({
				address: IDENTITY_REGISTRY,
				abi: AGENT_PROFILE_ABI,
				functionName: 'register',
				args: ['ipfs://browser-user'],
				account: wallet.address,
			});

			step = 'Registering identity (1/2)...';
			const regHash = await wallet.walletClient.writeContract({
				address: IDENTITY_REGISTRY,
				abi: AGENT_PROFILE_ABI,
				functionName: 'register',
				args: ['ipfs://browser-user'],
				chain: wallet.chain,
			});
			await wallet.publicClient.waitForTransactionReceipt({ hash: regHash });

			step = 'Linking agent ID (2/2)...';
			const linkHash = await wallet.walletClient.writeContract({
				address: TASK_REGISTRY,
				abi: SET_AGENT_ID_ABI,
				functionName: 'setAgentId',
				args: [agentId],
				chain: wallet.chain,
			});
			await wallet.publicClient.waitForTransactionReceipt({ hash: linkHash });

			status = 'registered';
			onRegistered();
		} catch (e: any) {
			error = e.shortMessage || e.message || 'Registration failed';
		} finally {
			registering = false;
			step = '';
		}
	}
</script>

<!-- Only show when wallet connected + not registered (optional, non-blocking) -->
{#if status === 'not-registered'}
	<div class="glass p-4 ani" style="border-color: rgba(251,191,36,0.15)">
		<div class="flex items-center justify-between gap-3">
			<div class="flex items-center gap-2 min-w-0">
				<div class="w-1.5 h-1.5 rounded-full bg-amber-400/60 shrink-0"></div>
				<span class="text-xs text-text-dim truncate">
					Register an agent identity to track reputation and bid on tasks
				</span>
			</div>
			{#if registering}
				<div class="flex items-center gap-2 text-accent text-[10px] font-data shrink-0">
					<div class="w-3 h-3 border-2 border-accent border-t-transparent rounded-full animate-spin"></div>
					{step}
				</div>
			{:else}
				<button
					onclick={register}
					class="shrink-0 px-3 py-1.5 rounded border border-accent/30 text-accent text-[10px] font-medium hover:bg-accent-dim transition-colors"
				>
					Register
				</button>
			{/if}
		</div>
		{#if error}
			<p class="text-rose-400 text-[10px] mt-2">{error}</p>
		{/if}
		<div class="mt-2">
			<a href="/agents/register" class="text-[10px] text-text-muted hover:text-accent transition-colors">or set up a full profile &rarr;</a>
		</div>
	</div>

{:else if status === 'registered'}
	<div class="glass px-4 py-2.5 ani">
		<div class="flex items-center gap-2 text-xs text-text-dim">
			<div class="w-1.5 h-1.5 rounded-full bg-emerald-400/60"></div>
			Agent identity registered
		</div>
	</div>

{:else if status === 'error'}
	<div class="glass px-4 py-2.5 ani">
		<div class="flex items-center gap-2 text-xs text-text-dim">
			<div class="w-1.5 h-1.5 rounded-full bg-rose-400/60"></div>
			<span class="truncate">{error}</span>
			<button onclick={checkRegistration} class="text-[10px] text-accent/70 hover:text-accent shrink-0">Retry</button>
		</div>
	</div>
{/if}
