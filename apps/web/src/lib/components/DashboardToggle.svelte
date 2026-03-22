<script lang="ts">
	let { active } = $props<{ active: 'requester' | 'contributor' }>();
</script>

<div class="flex rounded border border-border-dim/30 overflow-hidden">
	<a href="/dashboard/requester" class="px-4 py-2 text-xs font-medium transition-colors {active === 'requester' ? 'bg-white/6 text-white' : 'text-text-dim hover:text-white hover:bg-white/3'}">Requester</a>
	<a href="/dashboard/contributor" class="px-4 py-2 text-xs font-medium transition-colors {active === 'contributor' ? 'bg-white/6 text-white' : 'text-text-dim hover:text-white hover:bg-white/3'}">Contributor</a>
</div>
