<script lang="ts">
	import type { Snippet } from 'svelte';

	let { title, children }: { title: string; children: Snippet } = $props();

	// Copies from the shared library, which only opens after logging in
	const icons = ['strawberry', 'milk', 'carrot', 'coffee', 'grape'];
</script>

<section class="label-scallop mx-auto w-full max-w-sm">
	<div class="mb-4 flex justify-center gap-2" aria-hidden="true">
		{#each icons as icon (icon)}
			<img src="/icons/{icon}.svg" alt="" class="h-14 w-14 min-w-0" />
		{/each}
	</div>
	<h1 class="text-center text-[2rem] font-black leading-none">{title}</h1>
	{@render children()}
</section>
