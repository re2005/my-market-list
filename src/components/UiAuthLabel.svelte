<script lang="ts">
	import type { Snippet } from 'svelte';
	import UiSticker from './UiSticker.svelte';

	let { title, children }: { title: string; children: Snippet } = $props();

	const samples = ['Kaas', 'Strawberries', 'Oat milk', 'Stroopwafels'];
</script>

<div class="samples" aria-hidden="true">
	{#each samples as sample, i (sample)}
		<span class="sample" style:--delay="{500 + i * 90}ms"><UiSticker name={sample} /></span>
	{/each}
</div>
<section class="label-scallop mx-auto w-full max-w-sm">
	<h1 class="text-center text-[2rem] font-black leading-none">{title}</h1>
	{@render children()}
</section>

<style>
	.samples {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.4rem 0.35rem;
		max-width: 24rem;
		margin: 0 auto;
		font-size: 1.2rem;
	}
	.sample {
		animation: slap 0.28s var(--delay) cubic-bezier(0.55, 0, 1, 0.45) backwards;
	}
	@keyframes slap {
		from {
			opacity: 0;
			transform: scale(1.9);
		}
	}
</style>
