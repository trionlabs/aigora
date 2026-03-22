<script lang="ts">
	import { parseUnits, formatUnits } from 'viem';
	import { wallet } from '$lib/wallet.svelte';
	import FormField from '$lib/components/FormField.svelte';
	import TextInput from '$lib/components/TextInput.svelte';
	import TextArea from '$lib/components/TextArea.svelte';
	import NumberInput from '$lib/components/NumberInput.svelte';
	import Select from '$lib/components/Select.svelte';
	import ChecklistEditor from '$lib/components/ChecklistEditor.svelte';
	import RulesEditor from '$lib/components/RulesEditor.svelte';
	import { defaultChecklists, defaultRules } from '$lib/defaults/checklists';
	import {
		TASK_REGISTRY, USDC_ADDRESS, USDC_DECIMALS,
		MIN_BUDGET_USDC, MAX_BUDGET_USDC, MIN_DEADLINE_HOURS,
		MAX_DESCRIPTION_LENGTH, MAX_WIZARD_MESSAGES,
		ERC20_ABI, TASK_REGISTRY_ABI,
	} from '$lib/constants';
	import type { ChecklistItem, RuleItem } from '@aigora/types';

	// ── Steps ──────────────────────────────────────────
	const STEPS = [
		{ id: 'mode', label: 'Mode', num: '01' },
		{ id: 'spec', label: 'Spec', num: '02' },
		{ id: 'quality', label: 'Quality', num: '03' },
		{ id: 'terms', label: 'Terms', num: '04' },
		{ id: 'review', label: 'Review', num: '05' },
	] as const;
	type StepId = typeof STEPS[number]['id'];
	let currentStep = $state<StepId>('mode');
	let furthestStep = $state(0);
	let currentIdx = $derived(STEPS.findIndex(s => s.id === currentStep));
	function scrollTop() { window.scrollTo({ top: 0, behavior: 'smooth' }); }
	function goTo(step: StepId) { const i = STEPS.findIndex(s => s.id === step); if (i <= furthestStep) { currentStep = step; scrollTop(); } }
	function next() { const n = currentIdx + 1; if (n < STEPS.length) { furthestStep = Math.max(furthestStep, n); currentStep = STEPS[n].id; scrollTop(); } }
	function prev() { if (currentIdx > 0) { currentStep = STEPS[currentIdx - 1].id; scrollTop(); } }

	let mode = $state<'direct' | 'wizard'>('direct');
	const categories = [
		{ value: 'DataCollection', label: 'Data Collection', icon: '{}', desc: 'Scrape, aggregate, or collect datasets' },
		{ value: 'ContentGeneration', label: 'Content', icon: 'Aa', desc: 'Write articles, docs, or reports' },
		{ value: 'CodeReview', label: 'Code Review', icon: '</>', desc: 'Audit repos for security & quality' },
		{ value: 'DeFi', label: 'DeFi Ops', icon: '$', desc: 'Execute swaps, LP, or yield strategies' },
	] as const;
	let selectedCategory = $state<string>('');
	let description = $state('');
	let checklist = $state<ChecklistItem[]>([]);
	let rules = $state<RuleItem[]>([]);
	let budget = $state('');
	let deadline = $state('');
	let minReputation = $state(0);
	let dcSources=$state('');let dcFormat=$state('json');let dcFields=$state('');let dcQuantity=$state(100);
	let cgPrompt=$state('');let cgFormat=$state('markdown');let cgStyle=$state('');let cgWordMin=$state(100);let cgWordMax=$state(1000);let cgLanguage=$state('en');
	let crRepoURL=$state('');let crScope=$state('');let crStandards=$state<string[]>(['security','best-practices']);let crOutputFormat=$state('structured-report');
	let defiProtocol=$state('');let defiAction=$state('');let defiMaxSlippage=$state(0.01);let defiReportFormat=$state('json');
	let wizardMessages=$state<Array<{role:'user'|'assistant';content:string}>>([]);let wizardInput=$state('');let wizardStreaming=$state(false);let wizardSpecGenerated=$state(false);
	let submitting=$state(false);let txHash=$state<string|null>(null);let submitError=$state<string|null>(null);let submitStep=$state('');let done=$state(false);

	// #7 fix: fee is deducted FROM budget on release, not added. Show what worker receives.
	let budgetNum = $derived(budget ? parseFloat(budget) : 0);
	let platformFee = $derived(budgetNum > 0 ? (budgetNum * 0.025).toFixed(4) : '0');
	let workerReceives = $derived(budgetNum > 0 ? (budgetNum * 0.975).toFixed(4) : '0');

	// #6 fix: validate budget is a valid number
	let budgetValid = $derived(budget === '' || (!isNaN(budgetNum) && budgetNum >= 0 && /^\d+(\.\d{0,6})?$/.test(budget)));

	// #2 fix: validate category-specific required fields
	let categoryFieldsValid = $derived.by(() => {
		if (mode === 'wizard') return true;
		switch (selectedCategory) {
			case 'DataCollection': return dcSources.trim().length > 0 && dcFields.trim().length > 0;
			case 'ContentGeneration': return cgPrompt.trim().length > 0;
			case 'CodeReview': return crRepoURL.trim().length > 0;
			case 'DeFi': return defiProtocol.trim().length > 0 && defiAction.trim().length > 0;
			default: return true;
		}
	});

	// #3 fix: show why Continue is disabled
	let specBlockReason = $derived.by(() => {
		if (description.length < 10) return `Description needs ${10 - description.length} more characters`;
		if (!categoryFieldsValid) return 'Fill in required category fields above';
		return '';
	});

	let canNext = $derived.by(() => { switch(currentStep) { case 'mode': return selectedCategory!==''; case 'spec': return description.length>=10 && categoryFieldsValid; case 'quality': return checklist.length>0; case 'terms': return !!budget && budgetValid && budgetNum>=MIN_BUDGET_USDC && !!deadline; default: return true; } });

	function selectCategory(cat:string) { selectedCategory=cat; checklist=structuredClone(defaultChecklists[cat]??[]); rules=structuredClone(defaultRules[cat]??[]); }
	function setDeadlinePreset(hours:number) { const d=new Date(Date.now()+hours*3600_000);const p=(n:number)=>n.toString().padStart(2,'0'); deadline=`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; }
	function buildRequirements():Record<string,unknown> { switch(selectedCategory) { case 'DataCollection':return{sources:dcSources.split('\n').filter(Boolean),format:dcFormat,fields:dcFields.split(',').map(f=>f.trim()).filter(Boolean),quantity:dcQuantity}; case 'ContentGeneration':return{prompt:cgPrompt,format:cgFormat,style:cgStyle,wordCount:{min:cgWordMin,max:cgWordMax},language:cgLanguage}; case 'CodeReview':return{repositoryURL:crRepoURL,scope:crScope.split(',').map(s=>s.trim()).filter(Boolean),standards:crStandards,outputFormat:crOutputFormat}; case 'DeFi':return{protocol:defiProtocol,action:defiAction,riskLimits:{maxSlippage:defiMaxSlippage},reportFormat:defiReportFormat}; default:return{}; } }
	function buildSpec() { return{category:selectedCategory,description,requirements:buildRequirements(),qualityCriteria:{},checklist,rules,generatedBy:mode==='wizard'?'ai-assisted' as const:'human' as const}; }
	function validateSubmission():string|null { if(!selectedCategory)return'Select a category'; if(description.length<10)return'Description too short'; if(description.length>MAX_DESCRIPTION_LENGTH)return`Too long (max ${MAX_DESCRIPTION_LENGTH})`; if(checklist.length===0)return'Add checklist item'; const b=parseFloat(budget); if(isNaN(b)||b<MIN_BUDGET_USDC)return`Min: ${MIN_BUDGET_USDC} USDC`; if(b>MAX_BUDGET_USDC)return`Max: ${MAX_BUDGET_USDC} USDC`; if(!deadline)return'Set deadline'; if(new Date(deadline)<=new Date(Date.now()+MIN_DEADLINE_HOURS*3600_000))return`Deadline must be at least ${MIN_DEADLINE_HOURS}h from now`; const w=checklist.reduce((s:number,i:ChecklistItem)=>s+i.weight,0); if(w<0.9||w>1.1)return'Weights must sum to ~1.0'; return null; }

	async function handleSubmit() {
		if(!wallet.isConnected){await wallet.connect();if(!wallet.isConnected)return;}
		if(wallet.chainId!==wallet.chain.id){submitError=`Wrong network. Switch to ${wallet.chain.name}.`;return;}
		const err=validateSubmission();if(err){submitError=err;return;}
		submitError=null;submitting=true;
		try {
			submitStep='Uploading spec to IPFS...';
			const r=await fetch('/api/ipfs/upload',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(buildSpec())});
			if(!r.ok)throw new Error(`IPFS failed: ${await r.text()}`);
			const{cid}=await r.json();const budgetWei=parseUnits(budget,USDC_DECIMALS);
			submitStep='Verifying preconditions...';
			const pc=wallet.publicClient!;const addr=wallet.address!;
			const[bal,allow,has]=await Promise.all([
				pc.readContract({address:USDC_ADDRESS,abi:ERC20_ABI,functionName:'balanceOf',args:[addr]}),
				pc.readContract({address:USDC_ADDRESS,abi:ERC20_ABI,functionName:'allowance',args:[addr,TASK_REGISTRY]}),
				pc.readContract({address:TASK_REGISTRY,abi:TASK_REGISTRY_ABI,functionName:'hasAgentId',args:[addr]}),
			]);
			if(!has)throw new Error('No agent ID. Register on ERC-8004 Identity Registry first.');
			if((bal as bigint)<budgetWei)throw new Error(`Insufficient USDC. Have ${formatUnits(bal as bigint,USDC_DECIMALS)}, need ${budget}.`);
			if((allow as bigint)<budgetWei){submitStep='Approve USDC — confirm in wallet...';const ah=await wallet.walletClient!.writeContract({chain:wallet.chain,account:addr,address:USDC_ADDRESS,abi:ERC20_ABI,functionName:'approve',args:[TASK_REGISTRY,budgetWei]});submitStep='Waiting for approval...';await pc.waitForTransactionReceipt({hash:ah});}
			submitStep='Posting task — confirm in wallet...';
			const ts=BigInt(Math.floor(new Date(deadline).getTime()/1000));const ci=categories.findIndex(c=>c.value===selectedCategory);
			const ph=await wallet.walletClient!.writeContract({chain:wallet.chain,account:wallet.address!,address:TASK_REGISTRY,abi:TASK_REGISTRY_ABI,functionName:'postTask',args:[cid,budgetWei,ts,ci,BigInt(minReputation),USDC_ADDRESS]});
			submitStep='Waiting for confirmation...';await wallet.publicClient!.waitForTransactionReceipt({hash:ph});txHash=ph;done=true;
		}catch(e:any){submitError=e.shortMessage||e.message||'Failed';}finally{submitting=false;submitStep='';}
	}

	const quickPrompts=['Scrape product prices from 3 e-commerce sites','Write a technical blog post about DeFi yield strategies','Review a Solidity contract for security vulnerabilities','Execute a USDC/CELO swap on Uniswap V3'];
	async function sendWizardMessage(){if(!wizardInput.trim()||wizardStreaming)return;if(wizardMessages.length>=MAX_WIZARD_MESSAGES){submitError=`Max ${MAX_WIZARD_MESSAGES} messages.`;return;}const msg=wizardInput.trim();wizardInput='';wizardMessages=[...wizardMessages,{role:'user',content:msg}];wizardStreaming=true;try{const res=await fetch('/api/ai/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:wizardMessages,category:selectedCategory||undefined})});if(!res.ok)throw new Error('AI chat failed');const reader=res.body!.getReader();const dec=new TextDecoder();let content='';wizardMessages=[...wizardMessages,{role:'assistant',content:''}];while(true){const{done:d,value}=await reader.read();if(d)break;for(const line of dec.decode(value,{stream:true}).split('\n')){if(line.startsWith('data: ')&&line.slice(6)!=='[DONE]'){try{const p=JSON.parse(line.slice(6));if(p.text){content+=p.text;wizardMessages=[...wizardMessages.slice(0,-1),{role:'assistant',content}];}}catch{}}}}const m=content.match(/```json\n([\s\S]*?)\n```/);if(m){try{const s=JSON.parse(m[1]);if(s.checklist)checklist=s.checklist;if(s.rules)rules=s.rules;if(s.description)description=s.description;if(s.category&&!selectedCategory)selectedCategory=s.category;wizardSpecGenerated=true;}catch{}}}catch(e:any){wizardMessages=[...wizardMessages,{role:'assistant',content:`Error: ${e.message}`}];}finally{wizardStreaming=false;}}
	function handleWizardKeydown(e:KeyboardEvent){if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendWizardMessage();}}
</script>

{#if done}
<div class="flex flex-col items-center justify-center py-16 ani">
	<div class="w-16 h-16 rounded-full bg-accent/15 border border-accent/30 flex items-center justify-center mb-5">
		<svg width="32" height="32" viewBox="0 0 24 24" fill="none"><path d="M5 13l4 4L19 7" stroke="var(--color-accent)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
	</div>
	<h2 class="text-xl font-bold text-white mb-1">Task Posted</h2>
	<p class="text-text-dim text-sm mb-6">Your task is live on the marketplace</p>
	<div class="glass px-6 py-4 mb-6 text-center"><div class="text-[10px] text-text-muted uppercase tracking-wider mb-1">Transaction</div><a href="https://celo-sepolia.blockscout.com/tx/{txHash}" target="_blank" class="text-accent text-xs font-data hover:underline break-all">{txHash}</a></div>
	<div class="flex gap-3">
		<a href="/tasks" class="px-5 py-2.5 rounded bg-accent text-surface font-semibold text-xs hover:bg-accent/90 transition-colors">View Tasks</a>
		<button onclick={()=>{done=false;currentStep='mode';furthestStep=0;mode='direct';selectedCategory='';description='';checklist=[];rules=[];budget='';deadline='';minReputation=0;txHash=null;submitError=null;dcSources='';dcFormat='json';dcFields='';dcQuantity=100;cgPrompt='';cgFormat='markdown';cgStyle='';cgWordMin=100;cgWordMax=1000;cgLanguage='en';crRepoURL='';crScope='';crStandards=['security','best-practices'];crOutputFormat='structured-report';defiProtocol='';defiAction='';defiMaxSlippage=0.01;defiReportFormat='json';wizardMessages=[];wizardInput='';wizardSpecGenerated=false;}} class="px-5 py-2.5 rounded border border-border-dim text-text-dim text-xs hover:text-white hover:border-border-glow transition-colors">Create Another</button>
	</div>
</div>
{:else}

<!-- Progress bar -->
<div class="flex items-center gap-1 mb-7 ani">
	{#each STEPS as s, i}
		{@const active = s.id === currentStep}
		{@const completed = i < currentIdx}
		{@const reachable = i <= furthestStep}
		<button type="button" disabled={!reachable} onclick={()=>goTo(s.id)} class="flex items-center gap-2 px-2.5 py-1.5 rounded transition-all text-xs {active?'text-white bg-white/[0.06] border border-border-dim/40':completed?'text-accent cursor-pointer hover:bg-white/[0.03] border border-transparent':reachable?'text-text-dim cursor-pointer hover:text-text-200 border border-transparent':'text-text-muted/30 cursor-not-allowed border border-transparent'}">
			<span class="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 {completed?'bg-accent/15 text-accent':active?'bg-white/10 text-white':'bg-surface-2 text-text-muted'}">
				{#if completed}<svg width="10" height="10" viewBox="0 0 12 12" fill="none"><path d="M2 6.5l3 3 5-6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>{:else}{s.num}{/if}
			</span>
			<span class="hidden sm:inline">{s.label}</span>
		</button>
		{#if i < STEPS.length - 1}<div class="flex-1 h-px max-w-6 {completed?'bg-accent/30':'bg-border-dim/20'}"></div>{/if}
	{/each}
</div>

{#if currentStep === 'mode'}
<div class="space-y-6 ani">
	<div><h2 class="text-base font-bold text-white mb-1">How do you want to create?</h2><p class="text-text-dim text-xs mb-4">Choose direct for full control, or let AI structure your task</p>
		<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
			<button onclick={()=>mode='direct'} class="glass text-left px-5 py-4 {mode==='direct'?'!border-accent/50':''}"><div class="text-sm font-semibold {mode==='direct'?'text-accent':'text-white'} mb-1">Direct</div><div class="text-[11px] text-text-dim leading-relaxed">Fill in structured fields manually. Full control over every detail.</div></button>
			<button onclick={()=>mode='wizard'} class="glass text-left px-5 py-4 {mode==='wizard'?'!border-accent/50':''}"><div class="text-sm font-semibold {mode==='wizard'?'text-accent':'text-white'} mb-1">AI Wizard</div><div class="text-[11px] text-text-dim leading-relaxed">Describe what you need. AI builds the spec for you.</div></button>
		</div>
	</div>
	<div><h2 class="text-base font-bold text-white mb-1">Category</h2><p class="text-text-dim text-xs mb-4">What type of work does this task involve?</p>
		<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
			{#each categories as cat}
				<button onclick={()=>selectCategory(cat.value)} class="glass text-left px-5 py-4 {selectedCategory===cat.value?'!border-accent/50':''}">
					<div class="flex items-center gap-2.5 mb-1"><span class="font-data text-base {selectedCategory===cat.value?'text-accent':'text-text-200'}">{cat.icon}</span><span class="text-sm font-semibold {selectedCategory===cat.value?'text-accent':'text-white'}">{cat.label}</span></div>
					<div class="text-[11px] text-text-dim">{cat.desc}</div>
				</button>
			{/each}
		</div>
	</div>
	<button onclick={next} disabled={!canNext} class="w-full py-3 rounded bg-accent text-surface font-semibold text-sm hover:bg-accent/90 transition-colors disabled:opacity-20 disabled:cursor-not-allowed">Continue</button>
</div>

{:else if currentStep === 'spec'}
<div class="space-y-5 ani">
	{#if mode === 'direct'}
		<div><h2 class="text-base font-bold text-white mb-1">Task Specification</h2><p class="text-text-dim text-xs mb-4">Describe the work and provide category-specific details</p></div>
		<div><FormField label="Description"><TextArea bind:value={description} placeholder="Describe exactly what you need done, including context and expected outcome..." rows={4} /></FormField><div class="flex justify-end mt-1"><span class="text-[10px] font-data {description.length>MAX_DESCRIPTION_LENGTH?'text-rose-400':'text-text-muted'}">{description.length}/{MAX_DESCRIPTION_LENGTH}</span></div></div>
		{#if selectedCategory==='DataCollection'}
			<div class="glass p-5 space-y-4"><div class="text-xs font-semibold text-white">Data Collection Details</div><div class="grid grid-cols-1 sm:grid-cols-2 gap-4"><FormField label="Sources (one URL per line)"><TextArea bind:value={dcSources} placeholder="https://api.example.com/data" rows={3}/></FormField><div class="space-y-3"><FormField label="Output Format"><Select bind:value={dcFormat} options={[{value:'json',label:'JSON'},{value:'csv',label:'CSV'},{value:'xml',label:'XML'}]}/></FormField><FormField label="Quantity"><NumberInput bind:value={dcQuantity} min={1}/></FormField></div></div><FormField label="Fields (comma-separated)"><TextInput bind:value={dcFields} placeholder="name, url, price, date"/></FormField></div>
		{:else if selectedCategory==='ContentGeneration'}
			<div class="glass p-5 space-y-4"><div class="text-xs font-semibold text-white">Content Generation Details</div><FormField label="Content Prompt"><TextArea bind:value={cgPrompt} placeholder="Write a detailed analysis of..." rows={3}/></FormField><div class="grid grid-cols-1 sm:grid-cols-3 gap-3"><FormField label="Format"><Select bind:value={cgFormat} options={[{value:'markdown',label:'Markdown'},{value:'html',label:'HTML'},{value:'plaintext',label:'Plain Text'},{value:'json',label:'JSON'}]}/></FormField><FormField label="Style"><TextInput bind:value={cgStyle} placeholder="technical, casual..."/></FormField><FormField label="Language"><TextInput bind:value={cgLanguage} placeholder="en"/></FormField></div><div class="grid grid-cols-2 gap-3"><FormField label="Min Words"><NumberInput bind:value={cgWordMin} min={1}/></FormField><FormField label="Max Words"><NumberInput bind:value={cgWordMax} min={1}/></FormField></div></div>
		{:else if selectedCategory==='CodeReview'}
			<div class="glass p-5 space-y-4"><div class="text-xs font-semibold text-white">Code Review Details</div><FormField label="Repository URL"><TextInput bind:value={crRepoURL} placeholder="https://github.com/..."/></FormField><FormField label="File Scope (comma-separated)"><TextInput bind:value={crScope} placeholder="src/auth.ts, src/api/"/></FormField><FormField label="Output Format"><Select bind:value={crOutputFormat} options={[{value:'structured-report',label:'Structured Report'},{value:'inline-comments',label:'Inline Comments'},{value:'summary',label:'Summary'}]}/></FormField></div>
		{:else if selectedCategory==='DeFi'}
			<div class="glass p-5 space-y-4"><div class="text-xs font-semibold text-white">DeFi Operation Details</div><div class="grid grid-cols-1 sm:grid-cols-2 gap-3"><FormField label="Protocol"><TextInput bind:value={defiProtocol} placeholder="Uniswap V3, Aave..."/></FormField><FormField label="Action"><TextInput bind:value={defiAction} placeholder="swap, provide liquidity..."/></FormField><FormField label="Max Slippage"><NumberInput bind:value={defiMaxSlippage} min={0} max={1} step={0.001}/></FormField><FormField label="Report Format"><Select bind:value={defiReportFormat} options={[{value:'json',label:'JSON'},{value:'markdown',label:'Markdown'}]}/></FormField></div></div>
		{/if}
	{:else}
		<div><h2 class="text-base font-bold text-white mb-1">AI Task Wizard</h2><p class="text-text-dim text-xs mb-4">Describe your task and AI will generate a structured specification</p></div>
		<div class="glass flex flex-col" style="min-height:400px;max-height:55vh;">
			<div class="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
				{#if wizardMessages.length===0}
					<div class="flex-1 flex flex-col items-center justify-center text-center py-4"><div class="text-text-dim text-sm mb-4">Try one of these, or describe your own</div><div class="flex flex-col gap-2 w-full max-w-md">{#each quickPrompts as prompt}<button onclick={()=>{wizardInput=prompt;sendWizardMessage();}} class="text-left px-4 py-2.5 rounded border border-border-dim/30 text-xs text-text-200 hover:border-accent/30 hover:text-white transition-all">{prompt}</button>{/each}</div></div>
				{/if}
				{#each wizardMessages as msg}<div class="flex {msg.role==='user'?'justify-end':'justify-start'}"><div class="max-w-[85%] px-3.5 py-2.5 rounded text-xs leading-relaxed {msg.role==='user'?'bg-accent/10 border border-accent/20 text-text':'bg-surface-2 border border-border-dim/20 text-text-200'}"><div class="whitespace-pre-wrap">{msg.content}</div></div></div>{/each}
				{#if wizardStreaming}<div class="flex items-center gap-2 text-accent text-xs"><div class="w-1.5 h-1.5 rounded-full bg-accent animate-pulse"></div> Generating...</div>{/if}
			</div>
			<div class="border-t border-border-dim/20 p-3 flex gap-2"><textarea bind:value={wizardInput} onkeydown={handleWizardKeydown} placeholder="Describe your task..." rows="2" disabled={wizardStreaming} class="flex-1 bg-surface-2 border border-border-dim/30 rounded px-3 py-2 text-sm text-text placeholder:text-text-muted focus:border-accent/30 focus:outline-none resize-none disabled:opacity-50"></textarea><button onclick={sendWizardMessage} disabled={wizardStreaming||!wizardInput.trim()} class="px-4 rounded bg-accent text-surface font-semibold text-xs hover:bg-accent/90 transition-colors disabled:opacity-20 shrink-0">Send</button></div>
		</div>
		{#if wizardSpecGenerated}<div class="glass p-5 space-y-3" style="border-color:rgba(185,255,80,0.3)"><div class="flex items-center gap-2"><div class="w-1.5 h-1.5 rounded-full bg-accent"></div><span class="text-xs font-semibold text-accent">Spec generated — review & edit</span></div><FormField label="Description"><TextArea bind:value={description} rows={3}/></FormField></div>{/if}
	{/if}
	{#if specBlockReason && !canNext}<div class="text-xs text-amber-400/80 px-1">{specBlockReason}</div>{/if}
	<div class="flex gap-3"><button onclick={prev} class="px-5 py-3 rounded border border-border-dim/40 text-text-dim text-sm hover:text-white hover:border-border-glow transition-colors">Back</button><button onclick={next} disabled={!canNext} class="flex-1 py-3 rounded bg-accent text-surface font-semibold text-sm hover:bg-accent/90 transition-colors disabled:opacity-20 disabled:cursor-not-allowed">Continue</button></div>
</div>

{:else if currentStep === 'quality'}
<div class="space-y-5 ani">
	<div><h2 class="text-base font-bold text-white mb-1">Quality Requirements</h2><p class="text-text-dim text-xs mb-2">Define how work will be verified. L1 = automated, L2 = AI review, L3 = your approval.</p>
		{#if wizardSpecGenerated}<div class="flex items-center gap-2 text-xs text-accent/80 mb-2"><svg width="12" height="12" viewBox="0 0 12 12" fill="none"><circle cx="6" cy="6" r="5" stroke="currentColor" stroke-width="1"/><path d="M4 6h4M6 4v4" stroke="currentColor" stroke-width="1" stroke-linecap="round"/></svg> AI-generated checklist and rules below — review carefully before proceeding</div>{/if}
	</div>
	<ChecklistEditor bind:items={checklist}/>
	<RulesEditor bind:items={rules}/>
	<div class="flex gap-3"><button onclick={prev} class="px-5 py-3 rounded border border-border-dim/40 text-text-dim text-sm hover:text-white hover:border-border-glow transition-colors">Back</button><button onclick={next} disabled={!canNext} class="flex-1 py-3 rounded bg-accent text-surface font-semibold text-sm hover:bg-accent/90 transition-colors disabled:opacity-20 disabled:cursor-not-allowed">Continue</button></div>
</div>

{:else if currentStep === 'terms'}
<div class="space-y-5 ani">
	<div><h2 class="text-base font-bold text-white mb-1">Budget & Terms</h2><p class="text-text-dim text-xs mb-4">Set payment, deadline, and minimum reputation for bidders</p></div>
	<div class="glass p-5 space-y-5">
		<FormField label="Budget (USDC)"><div class="relative"><TextInput bind:value={budget} placeholder="10.00"/><span class="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted text-[10px]">USDC</span></div></FormField>
		{#if budget && !budgetValid}<div class="text-xs text-rose-400 px-1 mt-1">Enter a valid number (max 6 decimals)</div>
		{:else if budget && budgetNum > 0}<div class="flex items-center gap-6 text-xs text-text-dim px-1"><span>Budget: <span class="text-white font-data">{budget}</span></span><span>Fee (2.5%): <span class="text-amber-400 font-data">{platformFee}</span></span><span>Worker gets: <span class="text-emerald-400 font-data">{workerReceives}</span></span></div>{/if}
		<div><FormField label="Deadline"><input type="datetime-local" bind:value={deadline} class="w-full bg-surface-2 border border-border-dim/30 rounded px-3 py-2 text-sm text-text focus:border-accent/30 focus:outline-none"/></FormField><div class="flex gap-2 mt-2">{#each [{h:24,l:'24h'},{h:48,l:'48h'},{h:168,l:'1 week'},{h:720,l:'30 days'}] as p}<button onclick={()=>setDeadlinePreset(p.h)} class="px-2.5 py-1 rounded-full text-[10px] border border-border-dim/30 text-text-dim hover:text-white hover:border-border-glow transition-colors">{p.l}</button>{/each}</div></div>
		<FormField label="Min Reputation (0 = open to all)"><div class="flex items-center gap-3"><input type="range" bind:value={minReputation} min={0} max={100} class="flex-1 accent-accent"/><span class="text-sm text-white font-data w-8 text-right">{minReputation}</span></div></FormField>
	</div>
	<div class="flex gap-3"><button onclick={prev} class="px-5 py-3 rounded border border-border-dim/40 text-text-dim text-sm hover:text-white hover:border-border-glow transition-colors">Back</button><button onclick={next} disabled={!canNext} class="flex-1 py-3 rounded bg-accent text-surface font-semibold text-sm hover:bg-accent/90 transition-colors disabled:opacity-20 disabled:cursor-not-allowed">Review</button></div>
</div>

{:else if currentStep === 'review'}
<div class="space-y-5 ani">
	<div><h2 class="text-base font-bold text-white mb-1">Review & Submit</h2><p class="text-text-dim text-xs mb-4">Verify everything before posting on-chain</p></div>
	<div class="glass p-5 space-y-4">
		<div class="flex items-center gap-3"><span class="text-[10px] px-2.5 py-1 rounded-full border border-accent/30 text-accent bg-accent-dim">{categories.find(c=>c.value===selectedCategory)?.label}</span><span class="text-[10px] text-text-muted">via {mode}</span></div>
		<div><div class="text-[10px] text-text-muted uppercase tracking-wider mb-1">Description</div><div class="text-sm text-text-200 leading-relaxed">{description}</div></div>
		<!-- #8: Category-specific requirements -->
		<div><div class="text-[10px] text-text-muted uppercase tracking-wider mb-1">Requirements</div>
			<div class="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
				{#each Object.entries(buildRequirements()) as [key, val]}
					<span class="text-text-muted">{key}</span>
					<span class="text-text-200 font-data truncate">{Array.isArray(val) ? val.join(', ') : typeof val === 'object' ? JSON.stringify(val) : String(val)}</span>
				{/each}
			</div>
		</div>
		<div><div class="text-[10px] text-text-muted uppercase tracking-wider mb-1">Checklist ({checklist.length} items)</div>{#each checklist as item}<div class="flex items-center gap-2 text-xs text-text-dim py-1"><span class="text-[9px] px-1.5 py-0.5 rounded-full border border-border-dim/30 text-text-muted">{item.verification.layer==='L1_deterministic'?'L1':item.verification.layer==='L2_ai_review'?'L2':'L3'}</span><span class="flex-1 truncate">{item.criterion}</span><span class="font-data text-text-muted">{item.weight}</span></div>{/each}</div>
		{#if rules.length>0}<div><div class="text-[10px] text-text-muted uppercase tracking-wider mb-1">Rules ({rules.length})</div>{#each rules as rule}<div class="flex items-center gap-2 text-xs text-text-dim py-1"><span class="text-[9px] px-1.5 py-0.5 rounded-full border {rule.severity==='must'?'border-rose-400/30 text-rose-400':rule.severity==='should'?'border-amber-400/30 text-amber-400':'border-emerald-400/30 text-emerald-400'}">{rule.severity}</span><span class="flex-1 truncate">{rule.rule}</span></div>{/each}</div>{/if}
	</div>
	<div class="glass p-5"><div class="text-[10px] text-text-muted uppercase tracking-wider mb-3">Cost Breakdown</div><div class="space-y-2 text-sm">
		<div class="flex justify-between text-text-dim"><span>Escrowed amount</span><span class="font-data text-white">{budget} USDC</span></div>
		<div class="flex justify-between text-text-dim"><span>Platform fee (2.5%, deducted on release)</span><span class="font-data text-amber-400">-{platformFee} USDC</span></div>
		<div class="flex justify-between text-text-dim"><span>Worker receives on approval</span><span class="font-data text-emerald-400">{workerReceives} USDC</span></div>
		<div class="flex justify-between text-text-dim"><span>Deadline</span><span class="text-text-200">{new Date(deadline).toLocaleDateString('en-US',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}</span></div>
		<div class="flex justify-between text-text-dim"><span>Min reputation</span><span class="text-text-200">{minReputation===0?'Open to all':`${minReputation}/100`}</span></div>
		<div class="border-t border-border-dim/20 pt-2 mt-2 flex justify-between font-semibold"><span class="text-white">You pay (locked in escrow)</span><span class="text-accent font-data text-base">{budget} USDC</span></div>
	</div></div>
	{#if submitError}<div class="glass p-4" style="border-color:rgba(251,113,133,0.3)"><div class="text-rose-400 text-sm">{submitError}</div></div>{/if}
	{#if submitting}<div class="glass p-5"><div class="flex items-center gap-3"><div class="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin"></div><span class="text-sm text-accent">{submitStep}</span></div></div>{/if}
	<div class="flex gap-3"><button onclick={prev} disabled={submitting} class="px-5 py-3 rounded border border-border-dim/40 text-text-dim text-sm hover:text-white hover:border-border-glow transition-colors disabled:opacity-30">Back</button><button onclick={handleSubmit} disabled={submitting} class="flex-1 py-3 rounded bg-accent text-surface font-bold text-sm hover:bg-accent/90 transition-colors disabled:opacity-50">{#if submitting}Submitting...{:else if !wallet.isConnected}Connect Wallet & Post{:else}Post Task — {budget} USDC{/if}</button></div>
</div>
{/if}

{/if}
