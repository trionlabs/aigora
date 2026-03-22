<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	onMount(() => goto('/dashboard', { replaceState: true }));
</script>

<p class="text-text-dim text-sm">Redirecting...</p>
