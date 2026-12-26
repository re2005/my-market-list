<script lang="ts">
	import UiVisitCounting from './UiVisitCounting.svelte';

	let { buildNumber } = $props<{ buildNumber?: string | null }>();
	const currentYear = new Date().getFullYear();
	const shortBuild = $derived.by(() => buildNumber?.slice(0, 10) ?? null);
</script>

<footer class="flex flex-col items-center gap-3 px-4 pb-6 pt-10">
	<!-- Nothing to ask until Analytics is set up -->
	{#if import.meta.env.VITE_FIREBASE_MEASUREMENT_ID}
		<UiVisitCounting />
	{/if}
	<p class="label px-4 py-1.5 text-center text-sm">
		Made with ❤ in Amsterdam, {currentYear}
		{#if shortBuild}
			<span class="block text-xs text-[#5d6785]">Build {shortBuild}</span>
		{/if}
	</p>
</footer>
