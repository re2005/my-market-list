<script lang="ts">
	import { onDestroy, tick } from 'svelte';
	import { flip } from 'svelte/animate';
	import { cubicIn } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import { page } from '$app/state';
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
	let peeled: { uid: string; key: string; value: string; twins: number } | null = $state(null);
	let peeledTimer: ReturnType<typeof setTimeout> | undefined;
	onDestroy(() => clearTimeout(peeledTimer));

	// Other items on the list with the same name
	const twinsOf = (key: string, value: string) =>
		items.filter(([k, v]) => k !== key && v.toLowerCase() === value.toLowerCase()).length;

	// Once the item is added again, undo would put a second one on the list
	$effect(() => {
		if (!peeled || $loadingList || peeled.uid !== $currentUid) return;
		if (twinsOf(peeled.key, peeled.value) > peeled.twins) peeled = null;
	});

	// Stickers go on one by one when a list opens, and at once when you add one
	let openUid: string | null = null;
	$effect(() => {
		const uid = $loadingList ? null : $currentUid;
		tick().then(() => (openUid = uid));
	});

	const ms = (duration: number) => (prefersReducedMotion.current ? 0 : duration);

	function slap(_node: Element, { index }: { index: number }) {
		return {
			delay: ms(openUid === $currentUid ? 0 : 250 + Math.min(index, 14) * 45),
			duration: ms(280),
			easing: cubicIn,
			css: (t: number, u: number) => `--slap: ${u}; opacity: ${Math.min(1, t * 2.5)}`
		};
	}

	// eslint-disable-next-line @typescript-eslint/no-unused-vars -- Svelte always passes the node
	function peel(_node: Element) {
		return {
			duration: ms(520),
			css: (_t: number, u: number) =>
				`--gone: ${Math.min(1, u * 1.25)}; opacity: ${Math.min(1, (1 - u) * 3)}; z-index: 1`
		};
	}

	async function onPeel(event: MouseEvent, key: string, value: string) {
		const byKeyboard = event.detail === 0;
		const index = items.findIndex(([itemKey]) => itemKey === key);
		clearTimeout(peeledTimer);
		peeled = { uid: $currentUid!, key, value, twins: twinsOf(key, value) };
		peeledTimer = setTimeout(() => (peeled = null), 6000);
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
		if (peeled) restoreItem(peeled.uid, peeled.key, peeled.value);
		peeled = null;
	}
</script>

{#key $currentUid}
	{#if !$loadingList}
		<ul bind:this={listElement} class="stickers" aria-label="Items">
			{#each items as [key, value], index (key)}
				<li in:slap|global={{ index }} out:peel animate:flip={{ duration: ms(320) }}>
					<button
						type="button"
						data-key={key}
						aria-label="Remove {value}"
						onclick={(event) => onPeel(event, key, value)}
					>
						<UiSticker
							name={value}
							drawing={page.data.canDraw && $currentUid
								? drawingFor($currentUid, value)
								: undefined}
						/>
					</button>
				</li>
			{/each}
		</ul>

		{#if items.length}
			<p class="label mx-auto px-4 py-1.5 text-center text-sm">
				Got it? Tap a sticker to peel it off.
			</p>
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
	{#if peeled}
		<div class="label flex max-w-full items-center gap-3 py-1.5 pl-5 pr-1.5">
			<p class="min-w-0 truncate">Removed <b>{peeled.value}</b></p>
			<button type="button" class="btn flex-none" onclick={undo}>Undo</button>
		</div>
	{/if}
</div>

<style>
	.stickers {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		margin-inline: -0.5rem;
		font-size: clamp(0.95rem, 4.2vw, 1.1rem);
	}
	.stickers:empty {
		display: none;
	}
	li {
		max-width: 100%;
	}
	li button {
		display: block;
		max-width: 100%;
		/* The space between stickers, inside the button so small stickers stay easy to tap */
		padding: 0.2rem 0.1rem;
		border-radius: 1rem;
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
