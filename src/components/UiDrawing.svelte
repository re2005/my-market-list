<script lang="ts">
	import { page } from '$app/state';
	import { imageUrl } from '$lib/drawing';
	import { drawingFor, savedDrawing } from '$lib/drawings';
	import { currentUid } from '$lib/store';

	let { name, savedOnly = false }: { name: string; savedOnly?: boolean } = $props();

	const drawing = $derived(
		page.data.canDraw && $currentUid
			? (savedOnly ? savedDrawing : drawingFor)($currentUid, name)
			: undefined
	);
</script>

{#await drawing}
	<span class="drawing" class:pending={drawing}></span>
{:then svg}
	{#if svg}
		<img class="drawing" src={imageUrl(svg)} alt="" />
	{:else}
		<span class="drawing initial" aria-hidden="true">{[...name.trim()][0]}</span>
	{/if}
{/await}

<style>
	.drawing {
		display: block;
		flex: none;
		width: var(--drawing, 4.5rem);
		height: var(--drawing, 4.5rem);
	}
	.initial {
		display: grid;
		place-items: center;
		font-size: calc(var(--drawing, 4.5rem) * 0.6);
		font-weight: 700;
		line-height: 1;
	}
	.pending {
		border-radius: 50%;
		background: #e5eeff;
		animation: pending 1s ease-in-out infinite alternate;
	}
	@keyframes pending {
		to {
			opacity: 0.4;
		}
	}
</style>
