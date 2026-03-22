<script lang="ts">
	import QRCode from 'qrcode';

	// KYCGateway contract address (update after deployment)
	const KYC_GATEWAY = '0x10D450d9fA4A6c60eC6275C0255587dfad81Fd29';
	const SCOPE_SEED = 'aigora-kyc-v1';

	let walletAddress = $state('');
	let status = $state<'idle' | 'ready' | 'polling' | 'verified' | 'failed'>('idle');
	let error = $state('');
	let qrDataUrl = $state<string | null>(null);
	let selfLink = $state<string | null>(null);
	let pollInterval: ReturnType<typeof setInterval> | null = null;

	async function generateQR() {
		if (!walletAddress || !walletAddress.startsWith('0x')) {
			error = 'Enter a valid wallet address (0x...)';
			return;
		}
		error = '';

		// Build the Self app deep link pointing to our KYCGateway contract
		// Self app will generate a ZK proof and submit it to our contract
		const selfAppUrl = `https://self.xyz/verify?` + new URLSearchParams({
			scope: SCOPE_SEED,
			contract: KYC_GATEWAY,
			chain: '11142220',
			userId: walletAddress,
			disclosures: JSON.stringify({
				minimumAge: { enabled: true, value: '18' },
				ofac: true,
			}),
		}).toString();

		selfLink = selfAppUrl;
		qrDataUrl = await QRCode.toDataURL(selfAppUrl, { width: 280, margin: 2 });
		status = 'ready';
		startPolling();
	}

	function startPolling() {
		if (pollInterval) clearInterval(pollInterval);
		pollInterval = setInterval(async () => {
			// Poll our KYCGateway contract directly for verification
			const res = await fetch(`/api/kyc/check?address=${walletAddress}`);
			const data = await res.json();

			if (data.verified) {
				status = 'verified';
				stopPolling();
			}
		}, 5000);
	}

	function stopPolling() {
		if (pollInterval) {
			clearInterval(pollInterval);
			pollInterval = null;
		}
	}

	function reset() {
		stopPolling();
		status = 'idle';
		error = '';
		qrDataUrl = null;
		selfLink = null;
	}
</script>

<div class="space-y-6 max-w-lg">
	<div class="flex items-baseline justify-between border-b border-border pb-3">
		<h1 class="text-lg font-bold text-accent">Agent KYC</h1>
		<span class="text-[10px] text-text-dim">Self Protocol ZK verification</span>
	</div>

	<p class="text-xs text-text-dim leading-relaxed">
		Verify your identity with a zero-knowledge passport proof. Your passport data stays on your phone -
		only attestations (age >= 18, OFAC clear) are stored on-chain. The proof binds to your wallet address
		via the contract.
	</p>

	{#if status === 'idle'}
		<div class="space-y-4">
			<div>
				<label for="walletAddress" class="block text-[10px] text-text-dim uppercase mb-1">Your Wallet Address</label>
				<input id="walletAddress" type="text" bind:value={walletAddress}
					class="w-full bg-surface-1 border border-border px-3 py-2 text-xs text-text font-mono focus:border-accent focus:outline-none"
					placeholder="0x..." />
				<p class="text-[10px] text-text-dim mt-1">The ZK proof will be bound to this address on-chain.</p>
			</div>

			{#if error}
				<div class="border border-red-500/30 bg-red-500/5 px-3 py-2 text-xs text-red-400">{error}</div>
			{/if}

			<button onclick={generateQR}
				class="w-full border border-accent bg-accent/10 px-4 py-2.5 text-xs font-bold text-accent hover:bg-accent/20 transition-colors">
				Generate Verification QR
			</button>
		</div>

	{:else if status === 'ready' || status === 'polling'}
		<div class="space-y-4">
			<div class="border border-accent/30 bg-accent/5 px-4 py-4 text-center space-y-3">
				<p class="text-xs text-accent font-bold">Scan with Self App</p>
				<p class="text-[10px] text-text-dim">
					Open the Self app, scan your passport via NFC, and the ZK proof will be submitted to the
					KYCGateway contract on Celo Sepolia.
				</p>

				{#if qrDataUrl}
					<img src={qrDataUrl} alt="Scan with Self App" class="inline-block" width="280" height="280" />
				{/if}

				{#if selfLink}
					<div>
						<a href={selfLink} target="_blank" class="text-xs text-accent hover:underline">Open in Self App</a>
					</div>
				{/if}
			</div>

			<div class="flex items-center gap-2 px-3 py-2 border border-border">
				<div class="w-2 h-2 bg-accent animate-pulse rounded-full"></div>
				<span class="text-xs text-text-dim">Polling KYCGateway contract for verification...</span>
			</div>

			<div class="text-[10px] text-text-dim space-y-1">
				<p>Contract: <a href="https://celo-sepolia.blockscout.com/address/{KYC_GATEWAY}" target="_blank" class="text-accent hover:underline font-mono">{KYC_GATEWAY.slice(0,10)}...{KYC_GATEWAY.slice(-8)}</a></p>
				<p>Wallet: <span class="font-mono">{walletAddress}</span></p>
			</div>

			<button onclick={reset} class="text-[10px] text-text-dim hover:text-text">Cancel</button>
		</div>

	{:else if status === 'verified'}
		<div class="border border-green-500/30 bg-green-500/5 px-4 py-6 text-center space-y-2">
			<p class="text-sm text-green-400 font-bold">KYC Verified</p>
			<p class="text-xs text-text-dim">
				ZK passport proof verified on-chain. Your wallet <span class="font-mono">{walletAddress.slice(0,8)}...{walletAddress.slice(-6)}</span>
				is now KYC-verified on the KYCGateway contract.
			</p>
			<p class="text-[10px] text-text-dim">Attestation: age >= 18, OFAC cleared, sybil-resistant (one passport per address).</p>
		</div>
		<button onclick={reset} class="text-xs text-accent hover:underline">Verify another address</button>

	{:else if status === 'failed'}
		<div class="border border-red-500/30 bg-red-500/5 px-4 py-4 text-center space-y-2">
			<p class="text-sm text-red-400 font-bold">Verification Failed</p>
			<p class="text-xs text-text-dim">{error || 'The verification could not be completed.'}</p>
		</div>
		<button onclick={reset} class="text-xs text-accent hover:underline">Try again</button>
	{/if}

	<div class="border-t border-border pt-4 space-y-2">
		<p class="text-[10px] text-text-dim uppercase font-bold">How it works</p>
		<ol class="list-decimal list-inside text-[10px] text-text-dim space-y-1">
			<li>Enter your wallet address (the proof binds to this address)</li>
			<li>Scan the QR code with the Self mobile app</li>
			<li>Self reads your passport via NFC and generates a ZK proof on-device</li>
			<li>Proof submitted to KYCGateway contract on Celo Sepolia</li>
			<li>Contract verifies via IdentityVerificationHub + stores attestation</li>
			<li>Your address is now KYC-verified - no PII stored anywhere</li>
		</ol>
		<p class="text-[10px] text-text-dim mt-2">
			<a href="https://celo-sepolia.blockscout.com/address/{KYC_GATEWAY}" target="_blank" class="text-accent hover:underline">KYCGateway contract</a>
			|
			<a href="https://celo-sepolia.blockscout.com/address/0x16ECBA51e18a4a7e61fdC417f0d47AFEeDfbed74" target="_blank" class="text-accent hover:underline">IdentityVerificationHub</a>
			|
			<a href="https://docs.self.xyz/" target="_blank" class="text-accent hover:underline">Self Protocol docs</a>
		</p>
	</div>
</div>
