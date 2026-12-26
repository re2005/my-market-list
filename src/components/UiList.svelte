<script lang="ts">
	import { onDestroy, tick } from 'svelte';
	import { flip } from 'svelte/animate';
	import { prefersReducedMotion } from 'svelte/motion';
	import { scale } from 'svelte/transition';
	import {
		addItem,
		currentUid,
		list,
		listSuggest,
		loadingList,
		removeItem,
		restoreItem
	} from '$lib/store';
	import UiDrawing from './UiDrawing.svelte';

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
		<ul bind:this={listElement} class="paper products" aria-label="Items">
			{#each items as [key, value] (key)}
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
						<UiDrawing name={value} />
						<span class="name">{value}</span>
					</button>
				</li>
			{/each}
		</ul>

		{#if items.length}
			<p class="label mx-auto px-4 py-1.5 text-center text-sm">Got it? Tap an item to remove it.</p>
		{:else}
			<section class="paper text-center">
				<h2 class="text-3xl font-black leading-tight">Nothing on this list</h2>
				{#if regulars.length}
					<p class="mt-1 text-balance">Tap something you buy often, or type something new.</p>
					<ul class="products mt-3">
						{#each regulars as regular (regular)}
							<li>
								<button type="button" aria-label="Add {regular}" onclick={() => addItem(regular)}>
									<UiDrawing name={regular} />
									<span class="name">{regular}</span>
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
	.paper {
		margin-inline: -0.5rem;
		padding: 0.5rem;
		border-radius: 1.25rem;
		background: #fff;
	}
	.products {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(5.3rem, 1fr));
		row-gap: 0.25rem;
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
	.name {
		margin-top: 0.125rem;
		max-width: 100%;
		hyphens: auto;
		overflow-wrap: anywhere;
		text-wrap: balance;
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
