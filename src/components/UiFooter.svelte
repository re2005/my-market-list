<script lang="ts">
	let { buildNumber } = $props<{ buildNumber?: string | null }>();
	const currentYear = new Date().getFullYear();
	const shortBuild = $derived.by(() => buildNumber?.slice(0, 10) ?? null);
</script>

<footer class="flex justify-center px-4 pb-6 pt-10">
	<p class="label px-4 py-1.5 text-center text-sm">
		Made with ❤ in Amsterdam, {currentYear}
		{#if shortBuild}
			<span class="block text-xs text-[#5d6785]">Build {shortBuild}</span>
		{/if}
	</p>
</footer>
