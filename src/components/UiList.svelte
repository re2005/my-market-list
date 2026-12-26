<script lang="ts">
	import { onDestroy, tick } from 'svelte';
	import { flip } from 'svelte/animate';
	import { prefersReducedMotion } from 'svelte/motion';
	import { scale } from 'svelte/transition';
	import { page } from '$app/state';
	import { imageUrl } from '$lib/drawing';
	import { drawingFor } from '$lib/drawings';
	import {
		addItem,
		currentUid,
		list,
		listSuggest,
		loadingList,
		removeItem,
		restoreItem
	} from '$lib/store';
	import UiSticker from './UiSticker.svelte';

	const items = $derived(Object.entries($list ?? {}).reverse());
	const regulars = $derived(
		Object.values($listSuggest ?? {})
			.filter(({ value }) => value)
			.sort((a, b) => b.amount - a.amount)
			.slice(0, 8)
			.map(({ value }) => value)
	);

	let listElement: HTMLUListElement | undefined = $state();
	let removed: { uid: string; key: string; value: string; twins: number } | null = $state(null);
	let removedTimer: ReturnType<typeof setTimeout> | undefined;
	onDestroy(() => clearTimeout(removedTimer));

	// Other items on the list with the same name
	const twinsOf = (key: string, value: string) =>
		items.filter(([k, v]) => k !== key && v.toLowerCase() === value.toLowerCase()).length;

	// Once the item is added again, undo would put a second one on the list
	$effect(() => {
		if (!removed || $loadingList || removed.uid !== $currentUid) return;
		if (twinsOf(removed.key, removed.value) > removed.twins) removed = null;
	});

	const ms = (duration: number) => (prefersReducedMotion.current ? 0 : duration);

	async function onRemove(event: MouseEvent, key: string, value: string) {
		const byKeyboard = event.detail === 0;
		const index = items.findIndex(([itemKey]) => itemKey === key);
		clearTimeout(removedTimer);
		removed = { uid: $currentUid!, key, value, twins: twinsOf(key, value) };
		removedTimer = setTimeout(() => (removed = null), 6000);
		navigator.vibrate?.(12);
		removeItem(key, 'list');

		// Keep keyboard users in place instead of dropping them at the top of the page
		if (byKeyboard) {
			await tick();
			const next = items[Math.min(index, items.length - 1)]?.[0];
			const target = next && listElement?.querySelector<HTMLElement>(`[data-key="${next}"]`);
			(target || document.getElementById('item'))?.focus();
		}
	}

	function undo() {
		if (removed) restoreItem(removed.uid, removed.key, removed.value);
		removed = null;
	}
</script>

{#key $currentUid}
	{#if !$loadingList}
		<ul bind:this={listElement} class="products" aria-label="Items">
			{#each items as [key, value] (key)}
				{@const drawing =
					page.data.canDraw && $currentUid ? drawingFor($currentUid, value) : undefined}
				<li
					transition:scale={{ duration: ms(200), start: 0.6 }}
					animate:flip={{ duration: ms(320) }}
				>
					<button
						type="button"
						data-key={key}
						aria-label="Remove {value}"
						onclick={(event) => onRemove(event, key, value)}
					>
						{#await drawing}
							<span class="drawing" class:pending={drawing}></span>
						{:then svg}
							{#if svg}
								<img class="drawing" src={imageUrl(svg)} alt="" />
							{:else}
								<span class="drawing initial" aria-hidden="true">{[...value.trim()][0]}</span>
							{/if}
						{/await}
						<span class="name">{value}</span>
					</button>
				</li>
			{/each}
		</ul>

		{#if items.length}
			<p class="label mx-auto px-4 py-1.5 text-center text-sm">Got it? Tap an item to remove it.</p>
		{:else}
			<section class="label-scallop mx-auto w-full max-w-md text-center">
				<h2 class="text-3xl font-black leading-tight">Nothing on this list</h2>
				{#if regulars.length}
					<p class="mt-1 text-balance">Tap something you buy often, or type something new.</p>
					<ul class="mt-4 flex flex-wrap items-center justify-center gap-x-2 gap-y-3 text-lg">
						{#each regulars as regular (regular)}
							<li class="max-w-full">
								<button
									type="button"
									class="regular"
									aria-label="Add {regular}"
									onclick={() => addItem(regular)}
								>
									<UiSticker name={regular} />
								</button>
							</li>
						{/each}
					</ul>
				{:else}
					<p class="mt-1 text-balance">Type the first thing you need in the box above.</p>
				{/if}
			</section>
		{/if}
	{:else}
		<p role="status" class="label mx-auto px-5 py-2">Getting the list…</p>
	{/if}
{/key}

<div role="status" class="toast">
	{#if removed}
		<div class="label flex max-w-full items-center gap-3 py-1.5 pl-5 pr-1.5">
			<p class="min-w-0 truncate">Removed <b>{removed.value}</b></p>
			<button type="button" class="btn flex-none" onclick={undo}>Undo</button>
		</div>
	{/if}
</div>

<style>
	/* White, so an orange or a carrot does not disappear into the fruit behind it */
	.products {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(5.3rem, 1fr));
		row-gap: 0.25rem;
		margin-inline: -0.5rem;
		padding: 0.5rem;
		border-radius: 1.25rem;
		background: #fff;
	}
	.products:empty {
		display: none;
	}
	li button {
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 100%;
		height: 100%;
		padding: 0.25rem 2px;
		border-radius: 0.75rem;
		font:
			500 0.8125rem/1.2 system-ui,
			sans-serif;
		text-align: center;
	}
	/* Touch screens keep :hover after a tap */
	@media (hover: hover) {
		li button:hover {
			background: #e5eeff;
		}
	}
	.drawing {
		display: block;
		width: 4.5rem;
		height: 4.5rem;
		margin-bottom: 0.125rem;
	}
	.initial {
		display: grid;
		place-items: center;
		font-size: 2.75rem;
		font-weight: 700;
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
	.name {
		max-width: 100%;
		hyphens: auto;
		overflow-wrap: anywhere;
		text-wrap: balance;
	}
	.regular {
		border-radius: 1rem;
	}
	.toast {
		position: fixed;
		inset: auto 0 max(1.25rem, env(safe-area-inset-bottom));
		z-index: 20;
		display: flex;
		justify-content: center;
		padding: 0 1rem;
		pointer-events: none;
	}
	.toast > div {
		pointer-events: auto;
	}
</style>
