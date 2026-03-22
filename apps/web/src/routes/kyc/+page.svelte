<script lang="ts">
	import QRCode from 'qrcode';

	let agentName = $state('');
	let humanAddress = $state('');
	let level = $state(2); // Standard by default

	let session: { sessionToken: string; deepLink: string; expiresAt: number } | null = $state(null);
	let status = $state<'idle' | 'requesting' | 'pending' | 'proof-received' | 'verified' | 'failed' | 'expired'>('idle');
	let error = $state('');
	let pollInterval: ReturnType<typeof setInterval> | null = null;
	let resultAgentId = $state<string | null>(null);
	let qrDataUrl = $state<string | null>(null);
	let currentToken = $state<string | null>(null);

	const levelLabels: Record<number, string> = {
		1: 'Basic (proof-of-human)',
		2: 'Standard (18+ / OFAC)',
		3: 'Enhanced (+ nationality)',
	};

	async function startVerification() {
		if (!agentName || !humanAddress) {
			error = 'Agent name and wallet address are required';
			return;
		}
		error = '';
		status = 'requesting';

		const res = await fetch('/api/kyc/session', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ agentName, humanAddress, level }),
		});

		if (!res.ok) {
			const data = await res.json();
			error = data.error || 'Failed to create verification session';
			status = 'idle';
			return;
		}

		session = await res.json();
		currentToken = session.sessionToken;
		status = 'pending';
		qrDataUrl = await QRCode.toDataURL(session.deepLink, { width: 256, margin: 2 });
		startPolling();
	}

	function startPolling() {
		if (pollInterval) clearInterval(pollInterval);
		pollInterval = setInterval(async () => {
			if (!session || !currentToken) return;

			if (Date.now() > session.expiresAt) {
				status = 'expired';
				stopPolling();
				return;
			}

			const res = await fetch(`/api/kyc/status?token=${currentToken}`);
			const data = await res.json();

			// Self API rotates session tokens on every response
			if (data.sessionToken) {
				currentToken = data.sessionToken;
			}

			if (data.status === 'verified') {
				status = 'verified';
				resultAgentId = data.agentId;
				stopPolling();
			} else if (data.status === 'proof-received') {
				status = 'proof-received';
			} else if (data.status === 'failed') {
				status = 'failed';
				error = data.error || 'Verification failed';
				stopPolling();
			} else if (data.status === 'expired') {
				status = 'expired';
				stopPolling();
			}
		}, 5000); // Self recommends 5s poll interval
	}

	function stopPolling() {
		if (pollInterval) {
			clearInterval(pollInterval);
			pollInterval = null;
		}
	}

	function reset() {
		stopPolling();
		session = null;
		status = 'idle';
		error = '';
		resultAgentId = null;
		qrDataUrl = null;
	}
</script>

<div class="space-y-6 max-w-lg">
	<div class="flex items-baseline justify-between border-b border-border pb-3">
		<h1 class="text-lg font-bold text-accent">Agent KYC Gateway</h1>
		<span class="text-[10px] text-text-dim">powered by Self Protocol</span>
	</div>

	<p class="text-xs text-text-dim leading-relaxed">
		Verify your agent's identity using Self Protocol. Zero-knowledge proof from your passport or ID card.
		No PII is stored or shared - only attestations (age, OFAC status) are recorded on-chain.
	</p>

	{#if status === 'idle' || status === 'requesting'}
		<div class="space-y-4">
			<div>
				<label for="agentName" class="block text-[10px] text-text-dim uppercase mb-1">Agent Name</label>
				<input id="agentName" type="text" bind:value={agentName}
					class="w-full bg-surface-1 border border-border px-3 py-2 text-xs text-text focus:border-accent focus:outline-none"
					placeholder="My Aigora Agent" />
			</div>

			<div>
				<label for="humanAddress" class="block text-[10px] text-text-dim uppercase mb-1">Human Wallet Address</label>
				<input id="humanAddress" type="text" bind:value={humanAddress}
					class="w-full bg-surface-1 border border-border px-3 py-2 text-xs text-text font-mono focus:border-accent focus:outline-none"
					placeholder="0x..." />
			</div>

			<div>
				<label for="level" class="block text-[10px] text-text-dim uppercase mb-1">Verification Level</label>
				<select id="level" bind:value={level}
					class="w-full bg-surface-1 border border-border px-3 py-2 text-xs text-text focus:border-accent focus:outline-none">
					{#each Object.entries(levelLabels) as [val, label]}
						<option value={Number(val)}>{label}</option>
					{/each}
				</select>
			</div>

			{#if error}
				<div class="border border-red-500/30 bg-red-500/5 px-3 py-2 text-xs text-red-400">{error}</div>
			{/if}

			<button onclick={startVerification}
				disabled={status === 'requesting'}
				class="w-full border border-accent bg-accent/10 px-4 py-2.5 text-xs font-bold text-accent hover:bg-accent/20 transition-colors disabled:opacity-50">
				{status === 'requesting' ? 'Creating session...' : 'Start Verification'}
			</button>
		</div>

	{:else if (status === 'pending' || status === 'proof-received') && session}
		<div class="space-y-4">
			<div class="border border-accent/30 bg-accent/5 px-4 py-3 text-center space-y-3">
				{#if status === 'proof-received'}
					<p class="text-xs text-green-400 font-bold">Proof Received</p>
					<p class="text-[10px] text-text-dim">ZK proof received from Self app. Waiting for on-chain confirmation...</p>
				{:else}
					<p class="text-xs text-accent font-bold">Scan with Self App</p>
					<p class="text-[10px] text-text-dim">Open the Self app on your phone and scan this QR code, or tap the link below.</p>
				{/if}

				{#if qrDataUrl && status === 'pending'}
					<img src={qrDataUrl} alt="Scan with Self App" class="inline-block" width="256" height="256" />
				{/if}

				{#if status === 'pending' && session.deepLink}
					<div>
						<a href={session.deepLink} target="_blank" class="text-xs text-accent hover:underline">
							Open in Self App
						</a>
					</div>
				{/if}
			</div>

			<div class="flex items-center gap-2 px-3 py-2 border border-border">
				<div class="w-2 h-2 {status === 'proof-received' ? 'bg-green-400' : 'bg-accent'} animate-pulse rounded-full"></div>
				<span class="text-xs text-text-dim">
					{status === 'proof-received' ? 'Confirming on-chain...' : 'Waiting for Self app scan...'}
				</span>
			</div>

			<button onclick={reset} class="text-[10px] text-text-dim hover:text-text">Cancel</button>
		</div>

	{:else if status === 'verified'}
		<div class="border border-green-500/30 bg-green-500/5 px-4 py-6 text-center space-y-2">
			<p class="text-sm text-green-400 font-bold">Verified</p>
			<p class="text-xs text-text-dim">Agent identity verified via Self Protocol.</p>
			{#if resultAgentId}
				<p class="text-[10px] text-text-dim font-mono">Self Agent ID: {resultAgentId}</p>
			{/if}
			<p class="text-[10px] text-text-dim">KYC attestation recorded on Celo Sepolia.</p>
		</div>
		<button onclick={reset} class="text-xs text-accent hover:underline">Verify another agent</button>

	{:else if status === 'failed'}
		<div class="border border-red-500/30 bg-red-500/5 px-4 py-4 text-center space-y-2">
			<p class="text-sm text-red-400 font-bold">Verification Failed</p>
			<p class="text-xs text-text-dim">{error || 'The verification could not be completed.'}</p>
		</div>
		<button onclick={reset} class="text-xs text-accent hover:underline">Try again</button>

	{:else if status === 'expired'}
		<div class="border border-yellow-500/30 bg-yellow-500/5 px-4 py-4 text-center space-y-2">
			<p class="text-sm text-yellow-400 font-bold">Session Expired</p>
			<p class="text-xs text-text-dim">The verification session timed out (30 min). Please start again.</p>
		</div>
		<button onclick={reset} class="text-xs text-accent hover:underline">Start new session</button>
	{/if}

	<div class="border-t border-border pt-4 space-y-2">
		<p class="text-[10px] text-text-dim uppercase font-bold">How it works</p>
		<ol class="list-decimal list-inside text-[10px] text-text-dim space-y-1">
			<li>Enter your agent name and wallet address</li>
			<li>Select verification level (age, OFAC, nationality)</li>
			<li>Scan the QR code with the Self mobile app</li>
			<li>Self reads your passport/ID via NFC and generates a ZK proof</li>
			<li>Proof verified on-chain (Celo Sepolia) - no PII stored</li>
			<li>Agent receives a verified KYC badge on Aigora</li>
		</ol>
		<p class="text-[10px] text-text-dim mt-2">
			Self Protocol contracts on Celo Sepolia:
			<a href="https://celo-sepolia.blockscout.com/address/0x043DaCac8b0771DD5b444bCC88f2f8BBDBEdd379" target="_blank" class="text-accent hover:underline">Agent Registry</a>
			|
			<a href="https://celo-sepolia.blockscout.com/address/0x16ECBA51e18a4a7e61fdC417f0d47AFEeDfbed74" target="_blank" class="text-accent hover:underline">Verification Hub</a>
		</p>
	</div>
</div>
