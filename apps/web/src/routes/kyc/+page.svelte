<script lang="ts">
	import QRCode from 'qrcode';

	const KYC_GATEWAY = '0x6B9a6220672D35fE257EF8dAfDFcF32ef44eeE3A';
	const SELF_API = 'https://app.ai.self.xyz/api/agent';

	let walletAddress = $state('');
	let agentName = $state('');
	let step = $state<'start' | 'scanning' | 'verified' | 'linking' | 'linked' | 'error'>('start');
	let error = $state('');
	let qrDataUrl = $state<string | null>(null);
	let deepLink = $state<string | null>(null);
	let currentToken = $state<string | null>(null);
	let selfAgentId = $state<number | null>(null);
	let pollInterval: ReturnType<typeof setInterval> | null = null;

	async function startVerification() {
		if (!walletAddress?.startsWith('0x') || !agentName) {
			error = 'Enter agent name and wallet address';
			return;
		}
		error = '';
		step = 'scanning';

		// Step 1: Create Self verification session via REST API (produces valid deep link)
		const res = await fetch('/api/kyc/session', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ agentName, humanAddress: walletAddress, level: 2 }),
		});

		if (!res.ok) {
			error = 'Failed to create verification session';
			step = 'error';
			return;
		}

		const data = await res.json();
		currentToken = data.sessionToken;
		deepLink = data.deepLink;
		qrDataUrl = await QRCode.toDataURL(data.deepLink, { width: 280, margin: 2 });
		startPolling();
	}

	function startPolling() {
		if (pollInterval) clearInterval(pollInterval);
		pollInterval = setInterval(async () => {
			if (!currentToken) return;

			const res = await fetch(`/api/kyc/status?token=${currentToken}`);
			const data = await res.json();

			// Rotate token
			if (data.sessionToken) currentToken = data.sessionToken;

			if (data.status === 'verified') {
				selfAgentId = data.agentId;
				step = 'verified';
				stopPolling();
			} else if (data.status === 'failed' || data.status === 'expired') {
				error = data.status === 'expired' ? 'Session expired (30 min)' : 'Verification failed';
				step = 'error';
				stopPolling();
			}
		}, 5000);
	}

	function stopPolling() {
		if (pollInterval) { clearInterval(pollInterval); pollInterval = null; }
	}

	function reset() {
		stopPolling();
		step = 'start';
		error = '';
		qrDataUrl = null;
		deepLink = null;
		selfAgentId = null;
		currentToken = null;
	}
</script>

<div class="space-y-6 max-w-lg">
	<div class="flex items-baseline justify-between border-b border-border pb-3">
		<h1 class="text-lg font-bold text-accent">Agent KYC</h1>
		<span class="text-[10px] text-text-dim">Self Protocol ZK verification</span>
	</div>

	<p class="text-xs text-text-dim leading-relaxed">
		Verify your identity with a zero-knowledge passport proof. Your passport data never leaves your phone.
		After verification, call <code class="text-accent">linkSelfAgent()</code> on the KYCGateway contract to bind
		the proof to your wallet on-chain.
	</p>

	{#if step === 'start'}
		<div class="space-y-4">
			<div>
				<label for="agentName" class="block text-[10px] text-text-dim uppercase mb-1">Agent Name</label>
				<input id="agentName" type="text" bind:value={agentName}
					class="w-full bg-surface-1 border border-border px-3 py-2 text-xs text-text focus:border-accent focus:outline-none"
					placeholder="My Aigora Agent" />
			</div>
			<div>
				<label for="walletAddress" class="block text-[10px] text-text-dim uppercase mb-1">Wallet Address</label>
				<input id="walletAddress" type="text" bind:value={walletAddress}
					class="w-full bg-surface-1 border border-border px-3 py-2 text-xs text-text font-mono focus:border-accent focus:outline-none"
					placeholder="0x..." />
			</div>

			{#if error}
				<div class="border border-red-500/30 bg-red-500/5 px-3 py-2 text-xs text-red-400">{error}</div>
			{/if}

			<button onclick={startVerification}
				class="w-full border border-accent bg-accent/10 px-4 py-2.5 text-xs font-bold text-accent hover:bg-accent/20 transition-colors">
				Start Verification
			</button>
		</div>

	{:else if step === 'scanning'}
		<div class="space-y-4">
			<div class="border border-accent/30 bg-accent/5 px-4 py-4 text-center space-y-3">
				<p class="text-xs font-bold text-accent">Step 1: Scan with Self App</p>
				<p class="text-[10px] text-text-dim">Open the Self app and scan this QR code to verify your passport.</p>

				{#if qrDataUrl}
					<img src={qrDataUrl} alt="Scan with Self App" class="inline-block" width="280" height="280" />
				{/if}

				{#if deepLink}
					<div><a href={deepLink} target="_blank" class="text-xs text-accent hover:underline">Open in Self App</a></div>
				{/if}
			</div>

			<div class="flex items-center gap-2 px-3 py-2 border border-border">
				<div class="w-2 h-2 bg-accent animate-pulse rounded-full"></div>
				<span class="text-xs text-text-dim">Waiting for Self app verification...</span>
			</div>

			<button onclick={reset} class="text-[10px] text-text-dim hover:text-text">Cancel</button>
		</div>

	{:else if step === 'verified'}
		<div class="space-y-4">
			<div class="border border-green-500/30 bg-green-500/5 px-4 py-4 text-center space-y-2">
				<p class="text-sm text-green-400 font-bold">Step 1 Complete: Identity Verified</p>
				<p class="text-xs text-text-dim">Self Protocol confirmed your passport via ZK proof.</p>
				<p class="text-xs text-text-dim font-mono">Self Agent ID: {selfAgentId}</p>
			</div>

			<div class="border border-accent/30 bg-accent/5 px-4 py-4 space-y-3">
				<p class="text-xs font-bold text-accent">Step 2: Link to KYCGateway on-chain</p>
				<p class="text-[10px] text-text-dim">
					Call <code class="text-accent">linkSelfAgent({selfAgentId})</code> on the KYCGateway contract
					from your wallet to bind this verification to your address. The contract will trustlessly
					verify your Self Agent ID on-chain.
				</p>
				<div class="bg-surface-1 border border-border px-3 py-2 text-[10px] font-mono text-text-dim space-y-1">
					<p>Contract: <a href="https://celo-sepolia.blockscout.com/address/{KYC_GATEWAY}" target="_blank" class="text-accent hover:underline">{KYC_GATEWAY}</a></p>
					<p>Function: linkSelfAgent(uint256 selfAgentId)</p>
					<p>Argument: {selfAgentId}</p>
					<p>Network: Celo Sepolia (11142220)</p>
				</div>
				<p class="text-[10px] text-text-dim">
					You can call this via <a href="https://celo-sepolia.blockscout.com/address/{KYC_GATEWAY}?tab=write_contract" target="_blank" class="text-accent hover:underline">Blockscout Write Contract</a>,
					or programmatically via the SDK.
				</p>
			</div>

			<button onclick={reset} class="text-xs text-accent hover:underline">Start over</button>
		</div>

	{:else if step === 'error'}
		<div class="border border-red-500/30 bg-red-500/5 px-4 py-4 text-center space-y-2">
			<p class="text-sm text-red-400 font-bold">Error</p>
			<p class="text-xs text-text-dim">{error}</p>
		</div>
		<button onclick={reset} class="text-xs text-accent hover:underline">Try again</button>
	{/if}

	<div class="border-t border-border pt-4 space-y-2">
		<p class="text-[10px] text-text-dim uppercase font-bold">How it works</p>
		<ol class="list-decimal list-inside text-[10px] text-text-dim space-y-1">
			<li>Self app scans your passport via NFC, generates ZK proof on-device</li>
			<li>Self Protocol verifies proof and mints a Self Agent ID (on-chain)</li>
			<li>You call <code class="text-accent">linkSelfAgent(agentId)</code> on our KYCGateway from your wallet</li>
			<li>KYCGateway trustlessly queries Self's registry to confirm the proof</li>
			<li>Your address is now KYC-verified on Aigora - no PII stored anywhere</li>
		</ol>
		<p class="text-[10px] text-text-dim mt-2">
			<a href="https://celo-sepolia.blockscout.com/address/{KYC_GATEWAY}" target="_blank" class="text-accent hover:underline">KYCGateway</a>
			|
			<a href="https://celo-sepolia.blockscout.com/address/0x043DaCac8b0771DD5b444bCC88f2f8BBDBEdd379" target="_blank" class="text-accent hover:underline">Self Agent Registry</a>
			|
			<a href="https://docs.self.xyz/" target="_blank" class="text-accent hover:underline">Self Protocol docs</a>
		</p>
	</div>
</div>
