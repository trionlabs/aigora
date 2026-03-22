<script lang="ts">
	import { wallet } from '$lib/wallet.svelte';
	import FormField from '$lib/components/FormField.svelte';
	import TextInput from '$lib/components/TextInput.svelte';
	import TextArea from '$lib/components/TextArea.svelte';
	import NumberInput from '$lib/components/NumberInput.svelte';
	import ChecklistEditor from '$lib/components/ChecklistEditor.svelte';
	import RulesEditor from '$lib/components/RulesEditor.svelte';
	import { defaultChecklists, defaultRules } from '$lib/defaults/checklists';
	import type { ChecklistItem, RuleItem } from '@aigora/types';

	// Mode
	let mode = $state<'direct' | 'wizard'>('direct');

	// Category
	const categories = [
		{ value: 'DataCollection', label: 'data collection', icon: '{}' },
		{ value: 'ContentGeneration', label: 'content gen', icon: 'Aa' },
		{ value: 'CodeReview', label: 'code review', icon: '</>' },
		{ value: 'DeFi', label: 'defi', icon: '$' },
	] as const;
	let selectedCategory = $state<string>('');

	// Spec fields
	let description = $state('');
	let checklist = $state<ChecklistItem[]>([]);
	let rules = $state<RuleItem[]>([]);

	// Submission fields
	let budget = $state('');
	let deadline = $state('');
	let minReputation = $state(0);

	// Category-specific fields
	// DataCollection
	let dcSources = $state('');
	let dcFormat = $state('json');
	let dcFields = $state('');
	let dcQuantity = $state(100);
	// ContentGeneration
	let cgPrompt = $state('');
	let cgFormat = $state('markdown');
	let cgStyle = $state('');
	let cgWordMin = $state(100);
	let cgWordMax = $state(1000);
	let cgLanguage = $state('en');
	// CodeReview
	let crRepoURL = $state('');
	let crScope = $state('');
	let crStandards = $state<string[]>(['security', 'best-practices']);
	let crOutputFormat = $state('structured-report');
	// DeFi
	let defiProtocol = $state('');
	let defiAction = $state('');
	let defiMaxSlippage = $state(0.01);
	let defiReportFormat = $state('json');

	// AI Wizard state
	let wizardMessages = $state<Array<{ role: 'user' | 'assistant'; content: string }>>([]);
	let wizardInput = $state('');
	let wizardStreaming = $state(false);
	let wizardSpecGenerated = $state(false);

	// Submission state
	let submitting = $state(false);
	let txHash = $state<string | null>(null);
	let submitError = $state<string | null>(null);
	let step = $state<'form' | 'review' | 'submitting' | 'done'>('form');

	function selectCategory(cat: string) {
		selectedCategory = cat;
		// Load defaults
		checklist = structuredClone(defaultChecklists[cat] ?? []);
		rules = structuredClone(defaultRules[cat] ?? []);
	}

	function buildRequirements(): Record<string, unknown> {
		switch (selectedCategory) {
			case 'DataCollection':
				return {
					sources: dcSources.split('\n').filter(Boolean),
					format: dcFormat,
					fields: dcFields.split(',').map((f) => f.trim()).filter(Boolean),
					quantity: dcQuantity,
				};
			case 'ContentGeneration':
				return {
					prompt: cgPrompt,
					format: cgFormat,
					style: cgStyle,
					wordCount: { min: cgWordMin, max: cgWordMax },
					language: cgLanguage,
				};
			case 'CodeReview':
				return {
					repositoryURL: crRepoURL,
					scope: crScope.split(',').map((s) => s.trim()).filter(Boolean),
					standards: crStandards,
					outputFormat: crOutputFormat,
				};
			case 'DeFi':
				return {
					protocol: defiProtocol,
					action: defiAction,
					riskLimits: { maxSlippage: defiMaxSlippage },
					reportFormat: defiReportFormat,
				};
			default:
				return {};
		}
	}

	function buildSpec() {
		return {
			category: selectedCategory,
			description,
			requirements: buildRequirements(),
			qualityCriteria: {},
			checklist,
			rules,
			generatedBy: mode === 'wizard' ? 'ai-assisted' : 'human',
		};
	}

	async function handleSubmit() {
		if (!wallet.isConnected) {
			await wallet.connect();
			if (!wallet.isConnected) return;
		}

		submitError = null;
		step = 'submitting';
		submitting = true;

		try {
			const spec = buildSpec();

			// 1. Upload spec to IPFS
			const ipfsRes = await fetch('/api/ipfs/upload', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(spec),
			});
			if (!ipfsRes.ok) throw new Error('IPFS upload failed');
			const { cid } = await ipfsRes.json();

			// 2. ERC20 approve
			const budgetWei = BigInt(Math.round(parseFloat(budget) * 1e6));
			const usdcAddress = '0x01C5C0122039549AD1493B8220cABEdD739BC44E' as const;
			const taskRegistryAddress = '0x424145f81391B9E379d50cf41A07a94b94EeC8Bd' as const;

			const erc20Abi = [
				{ name: 'approve', type: 'function', stateMutability: 'nonpayable', inputs: [{ name: 'spender', type: 'address' }, { name: 'amount', type: 'uint256' }], outputs: [{ type: 'bool' }] },
			] as const;

			const approveHash = await wallet.walletClient!.writeContract({
				chain: wallet.chain,
				account: wallet.address!,
				address: usdcAddress,
				abi: erc20Abi,
				functionName: 'approve',
				args: [taskRegistryAddress, budgetWei],
			});
			await wallet.publicClient!.waitForTransactionReceipt({ hash: approveHash });

			// 3. postTask
			const deadlineTs = BigInt(Math.floor(new Date(deadline).getTime() / 1000));
			const categoryEnum = categories.findIndex((c) => c.value === selectedCategory);

			const taskRegistryAbi = [
				{
					name: 'postTask',
					type: 'function',
					stateMutability: 'nonpayable',
					inputs: [
						{ name: 'specIPFS', type: 'string' },
						{ name: 'budget', type: 'uint256' },
						{ name: 'deadline', type: 'uint256' },
						{ name: 'category', type: 'uint8' },
						{ name: 'minReputation', type: 'uint256' },
						{ name: 'paymentToken', type: 'address' },
					],
					outputs: [{ type: 'uint256' }],
				},
			] as const;

			const postHash = await wallet.walletClient!.writeContract({
				chain: wallet.chain,
				account: wallet.address!,
				address: taskRegistryAddress,
				abi: taskRegistryAbi,
				functionName: 'postTask',
				args: [cid, budgetWei, deadlineTs, categoryEnum, BigInt(minReputation), usdcAddress],
			});
			const receipt = await wallet.publicClient!.waitForTransactionReceipt({ hash: postHash });

			txHash = postHash;
			step = 'done';
		} catch (e: any) {
			submitError = e.shortMessage || e.message || 'Transaction failed';
			step = 'form';
		} finally {
			submitting = false;
		}
	}

	// AI Wizard
	async function sendWizardMessage() {
		if (!wizardInput.trim() || wizardStreaming) return;

		const userMsg = wizardInput.trim();
		wizardInput = '';
		wizardMessages = [...wizardMessages, { role: 'user', content: userMsg }];
		wizardStreaming = true;

		try {
			const res = await fetch('/api/ai/chat', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					messages: wizardMessages,
					category: selectedCategory || undefined,
				}),
			});

			if (!res.ok) throw new Error('AI chat failed');

			const reader = res.body!.getReader();
			const decoder = new TextDecoder();
			let assistantContent = '';

			wizardMessages = [...wizardMessages, { role: 'assistant', content: '' }];

			while (true) {
				const { done, value } = await reader.read();
				if (done) break;

				const chunk = decoder.decode(value, { stream: true });
				const lines = chunk.split('\n');

				for (const line of lines) {
					if (line.startsWith('data: ')) {
						const data = line.slice(6);
						if (data === '[DONE]') continue;
						try {
							const parsed = JSON.parse(data);
							if (parsed.text) {
								assistantContent += parsed.text;
								wizardMessages = [
									...wizardMessages.slice(0, -1),
									{ role: 'assistant', content: assistantContent },
								];
							}
						} catch { /* skip non-JSON lines */ }
					}
				}
			}

			// Check if assistant generated a spec JSON block
			const jsonMatch = assistantContent.match(/```json\n([\s\S]*?)\n```/);
			if (jsonMatch) {
				try {
					const specData = JSON.parse(jsonMatch[1]);
					if (specData.checklist) checklist = specData.checklist;
					if (specData.rules) rules = specData.rules;
					if (specData.description) description = specData.description;
					if (specData.category && !selectedCategory) {
						selectedCategory = specData.category;
					}
					wizardSpecGenerated = true;
				} catch { /* invalid JSON, ignore */ }
			}
		} catch (e: any) {
			wizardMessages = [
				...wizardMessages,
				{ role: 'assistant', content: `Error: ${e.message}` },
			];
		} finally {
			wizardStreaming = false;
		}
	}

	function handleWizardKeydown(e: KeyboardEvent) {
		if (e.key === 'Enter' && !e.shiftKey) {
			e.preventDefault();
			sendWizardMessage();
		}
	}
</script>

<div class="flex flex-col gap-6">
	<!-- Header -->
	<div class="flex items-center justify-between ani">
		<div>
			<h1 class="text-accent text-lg font-bold tracking-wider">CREATE TASK</h1>
			<p class="text-text-dim text-xs mt-1">Post a bounty task to the Aigora marketplace</p>
		</div>
	</div>

	<!-- Mode Switcher -->
	<div class="flex gap-0.5 ani" style="animation-delay: 50ms">
		<button
			onclick={() => (mode = 'direct')}
			class="px-4 py-2 text-sm border transition-colors {mode === 'direct'
				? 'border-accent text-accent bg-accent/10'
				: 'border-border text-text-dim hover:text-text hover:border-border'}"
		>
			direct
		</button>
		<button
			onclick={() => (mode = 'wizard')}
			class="px-4 py-2 text-sm border transition-colors {mode === 'wizard'
				? 'border-accent text-accent bg-accent/10'
				: 'border-border text-text-dim hover:text-text hover:border-border'}"
		>
			AI wizard
		</button>
	</div>

	{#if step === 'done'}
		<!-- Success -->
		<div class="border border-green-500/50 bg-green-500/5 p-6 flex flex-col gap-3 ani">
			<h2 class="text-green-400 font-bold">Task Posted Successfully</h2>
			<p class="text-sm text-text-dim">Transaction: <a href="https://celo-sepolia.blockscout.com/tx/{txHash}" target="_blank" class="text-accent hover:underline">{txHash?.slice(0, 20)}...</a></p>
			<a href="/tasks" class="text-accent text-sm hover:underline">← Back to tasks</a>
		</div>
	{:else if mode === 'direct'}
		<!-- DIRECT MODE -->
		<div class="flex flex-col gap-5">
			<!-- Category selector -->
			<div class="ani" style="animation-delay: 100ms">
				<span class="text-[10px] uppercase tracking-wider text-text-dim block mb-2">Category</span>
				<div class="grid grid-cols-4 gap-2">
					{#each categories as cat}
						<button
							onclick={() => selectCategory(cat.value)}
							class="border py-3 px-2 text-center transition-colors {selectedCategory === cat.value
								? 'border-accent text-accent bg-accent/10'
								: 'border-border text-text-dim hover:text-text hover:border-border'}"
						>
							<div class="text-lg font-bold">{cat.icon}</div>
							<div class="text-[10px] mt-1">{cat.label}</div>
						</button>
					{/each}
				</div>
			</div>

			{#if selectedCategory}
				<!-- Description -->
				<div class="ani" style="animation-delay: 150ms">
					<FormField label="Description">
						<TextArea bind:value={description} placeholder="Describe what you need done..." rows={3} />
					</FormField>
				</div>

				<!-- Category-specific fields -->
				<div class="ani" style="animation-delay: 200ms">
					{#if selectedCategory === 'DataCollection'}
						<div class="grid grid-cols-2 gap-4">
							<FormField label="Sources (one URL per line)">
								<TextArea bind:value={dcSources} placeholder="https://api.example.com/data" rows={3} />
							</FormField>
							<div class="flex flex-col gap-3">
								<FormField label="Output Format">
									<select bind:value={dcFormat} class="w-full bg-surface-1 border border-border px-3 py-2 text-sm text-text focus:border-accent/50 focus:outline-none">
										<option value="json">JSON</option>
										<option value="csv">CSV</option>
										<option value="xml">XML</option>
									</select>
								</FormField>
								<FormField label="Quantity">
									<NumberInput bind:value={dcQuantity} min={1} />
								</FormField>
							</div>
							<FormField label="Fields (comma-separated)">
								<TextInput bind:value={dcFields} placeholder="name, url, price, date" />
							</FormField>
						</div>
					{:else if selectedCategory === 'ContentGeneration'}
						<div class="flex flex-col gap-3">
							<FormField label="Content Prompt">
								<TextArea bind:value={cgPrompt} placeholder="Write a detailed analysis of..." rows={3} />
							</FormField>
							<div class="grid grid-cols-3 gap-3">
								<FormField label="Format">
									<select bind:value={cgFormat} class="w-full bg-surface-1 border border-border px-3 py-2 text-sm text-text focus:border-accent/50 focus:outline-none">
										<option value="markdown">Markdown</option>
										<option value="html">HTML</option>
										<option value="plaintext">Plain Text</option>
										<option value="json">JSON</option>
									</select>
								</FormField>
								<FormField label="Style">
									<TextInput bind:value={cgStyle} placeholder="technical, casual..." />
								</FormField>
								<FormField label="Language">
									<TextInput bind:value={cgLanguage} placeholder="en" />
								</FormField>
							</div>
							<div class="grid grid-cols-2 gap-3">
								<FormField label="Min Words">
									<NumberInput bind:value={cgWordMin} min={1} />
								</FormField>
								<FormField label="Max Words">
									<NumberInput bind:value={cgWordMax} min={1} />
								</FormField>
							</div>
						</div>
					{:else if selectedCategory === 'CodeReview'}
						<div class="flex flex-col gap-3">
							<FormField label="Repository URL">
								<TextInput bind:value={crRepoURL} placeholder="https://github.com/..." />
							</FormField>
							<FormField label="File Scope (comma-separated paths)">
								<TextInput bind:value={crScope} placeholder="src/auth.ts, src/api/" />
							</FormField>
							<FormField label="Output Format">
								<select bind:value={crOutputFormat} class="w-full bg-surface-1 border border-border px-3 py-2 text-sm text-text focus:border-accent/50 focus:outline-none">
									<option value="structured-report">Structured Report</option>
									<option value="inline-comments">Inline Comments</option>
									<option value="summary">Summary</option>
								</select>
							</FormField>
						</div>
					{:else if selectedCategory === 'DeFi'}
						<div class="grid grid-cols-2 gap-3">
							<FormField label="Protocol">
								<TextInput bind:value={defiProtocol} placeholder="Uniswap V3, Aave..." />
							</FormField>
							<FormField label="Action">
								<TextInput bind:value={defiAction} placeholder="swap, provide liquidity..." />
							</FormField>
							<FormField label="Max Slippage">
								<NumberInput bind:value={defiMaxSlippage} min={0} max={1} step={0.001} />
							</FormField>
							<FormField label="Report Format">
								<select bind:value={defiReportFormat} class="w-full bg-surface-1 border border-border px-3 py-2 text-sm text-text focus:border-accent/50 focus:outline-none">
									<option value="json">JSON</option>
									<option value="markdown">Markdown</option>
								</select>
							</FormField>
						</div>
					{/if}
				</div>

				<!-- Checklist Editor -->
				<div class="ani" style="animation-delay: 250ms">
					<ChecklistEditor bind:items={checklist} />
				</div>

				<!-- Rules Editor -->
				<div class="ani" style="animation-delay: 300ms">
					<RulesEditor bind:items={rules} />
				</div>

				<!-- Submission fields -->
				<div class="border-t border-border pt-4 ani" style="animation-delay: 350ms">
					<span class="text-[10px] uppercase tracking-wider text-text-dim block mb-3">Bounty & Deadline</span>
					<div class="grid grid-cols-3 gap-4">
						<FormField label="Budget (USDC)">
							<TextInput bind:value={budget} placeholder="10.00" />
						</FormField>
						<FormField label="Deadline">
							<input
								type="datetime-local"
								bind:value={deadline}
								class="w-full bg-surface-1 border border-border px-3 py-2 text-sm text-text focus:border-accent/50 focus:outline-none"
							/>
						</FormField>
						<FormField label="Min Reputation (0 = none)">
							<NumberInput bind:value={minReputation} min={0} max={100} />
						</FormField>
					</div>
				</div>

				<!-- Submit -->
				<div class="ani" style="animation-delay: 400ms">
					{#if submitError}
						<div class="border border-red-400/50 bg-red-400/5 px-4 py-2 text-red-400 text-sm mb-3">{submitError}</div>
					{/if}
					<button
						onclick={handleSubmit}
						disabled={submitting || !description || !budget || !deadline || checklist.length === 0}
						class="w-full py-3 border border-accent text-accent font-bold hover:bg-accent/10 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
					>
						{#if submitting}
							posting task...
						{:else if !wallet.isConnected}
							connect wallet & post task
						{:else}
							post task ({budget || '0'} USDC)
						{/if}
					</button>
				</div>
			{/if}
		</div>

	{:else}
		<!-- AI WIZARD MODE -->
		<div class="flex flex-col gap-4">
			<!-- Optional category pre-select -->
			{#if !selectedCategory}
				<div class="ani" style="animation-delay: 100ms">
					<span class="text-[10px] uppercase tracking-wider text-text-dim block mb-2">Category (optional — AI can figure it out)</span>
					<div class="grid grid-cols-4 gap-2">
						{#each categories as cat}
							<button
								onclick={() => selectCategory(cat.value)}
								class="border py-2 px-2 text-center transition-colors border-border text-text-dim hover:text-text hover:border-border"
							>
								<div class="text-sm font-bold">{cat.icon}</div>
								<div class="text-[10px] mt-0.5">{cat.label}</div>
							</button>
						{/each}
					</div>
				</div>
			{/if}

			<!-- Chat -->
			<div class="border border-border flex flex-col ani" style="animation-delay: 150ms; min-height: 400px; max-height: 60vh;">
				<!-- Messages -->
				<div class="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
					{#if wizardMessages.length === 0}
						<div class="text-text-dim text-sm text-center py-8">
							Describe what task you need. The AI will help you create a structured specification.
						</div>
					{/if}
					{#each wizardMessages as msg}
						<div class="flex {msg.role === 'user' ? 'justify-end' : 'justify-start'}">
							<div class="max-w-[80%] px-3 py-2 text-sm {msg.role === 'user'
								? 'bg-accent/10 border border-accent/30 text-text'
								: 'bg-surface-1 border border-border text-text'}">
								<span class="text-[9px] text-text-dim block mb-1">{msg.role}</span>
								<div class="whitespace-pre-wrap">{msg.content}</div>
							</div>
						</div>
					{/each}
					{#if wizardStreaming}
						<div class="text-accent text-[10px] animate-pulse">AI is thinking...</div>
					{/if}
				</div>

				<!-- Input -->
				<div class="border-t border-border p-3 flex gap-2">
					<textarea
						bind:value={wizardInput}
						onkeydown={handleWizardKeydown}
						placeholder="Describe your task..."
						rows="2"
						disabled={wizardStreaming}
						class="flex-1 bg-surface-1 border border-border px-3 py-2 text-sm text-text placeholder:text-text-dim/50 focus:border-accent/50 focus:outline-none resize-none disabled:opacity-50"
					></textarea>
					<button
						onclick={sendWizardMessage}
						disabled={wizardStreaming || !wizardInput.trim()}
						class="px-4 border border-accent text-accent hover:bg-accent/10 transition-colors disabled:opacity-30 shrink-0"
					>
						send
					</button>
				</div>
			</div>

			<!-- Generated spec review -->
			{#if wizardSpecGenerated}
				<div class="border border-accent/30 p-4 flex flex-col gap-4 ani">
					<h3 class="text-accent text-sm font-bold">Generated Specification — Review & Edit</h3>

					<FormField label="Description">
						<TextArea bind:value={description} rows={3} />
					</FormField>

					<ChecklistEditor bind:items={checklist} />
					<RulesEditor bind:items={rules} />

					<!-- Submission fields -->
					<div class="border-t border-border pt-4">
						<span class="text-[10px] uppercase tracking-wider text-text-dim block mb-3">Bounty & Deadline</span>
						<div class="grid grid-cols-3 gap-4">
							<FormField label="Budget (USDC)">
								<TextInput bind:value={budget} placeholder="10.00" />
							</FormField>
							<FormField label="Deadline">
								<input
									type="datetime-local"
									bind:value={deadline}
									class="w-full bg-surface-1 border border-border px-3 py-2 text-sm text-text focus:border-accent/50 focus:outline-none"
								/>
							</FormField>
							<FormField label="Min Reputation (0 = none)">
								<NumberInput bind:value={minReputation} min={0} max={100} />
							</FormField>
						</div>
					</div>

					{#if submitError}
						<div class="border border-red-400/50 bg-red-400/5 px-4 py-2 text-red-400 text-sm">{submitError}</div>
					{/if}
					<button
						onclick={handleSubmit}
						disabled={submitting || !description || !budget || !deadline || checklist.length === 0}
						class="w-full py-3 border border-accent text-accent font-bold hover:bg-accent/10 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
					>
						{#if submitting}
							posting task...
						{:else if !wallet.isConnected}
							connect wallet & post task
						{:else}
							post task ({budget || '0'} USDC)
						{/if}
					</button>
				</div>
			{/if}
		</div>
	{/if}
</div>
