<script lang="ts">
	import { removeItem } from '$lib/store';
	import IconClose from './icons/icon-close.svelte';
	import UiDrawing from './UiDrawing.svelte';

	let {
		suggestsList,
		item,
		onAddItem
	}: {
		suggestsList: Record<string, { value: string; amount: number }> | null;
		item: string;
		onAddItem: (suggest: string) => void;
	} = $props();

	let sureToRemove = $state('');
	// Typing moves on from the question
	$effect(() => {
		void item;
		sureToRemove = '';
	});

	const suggests = $derived.by(() => {
		const query = item.trim().toLowerCase();
		if (query.length < 2) return [];
		return Object.values(suggestsList ?? {})
			.filter(({ value }) => value?.toLowerCase().includes(query))
			.sort((a, b) => b.amount - a.amount)
			.map(({ value }) => value);
	});
</script>

{#if suggests.length}
	<ul class="label sheet" aria-label="Used before">
		{#each suggests as suggest (suggest)}
			<li class="flex min-h-14 items-center gap-2">
				{#if sureToRemove === suggest}
					<p class="min-w-0 flex-1 truncate pl-2">Forget {suggest}?</p>
					<button
						type="button"
						class="btn btn-quiet px-4"
						onclick={() => {
							removeItem(suggest, 'list_suggest');
							sureToRemove = '';
						}}>Forget</button
					>
					<button type="button" class="btn px-4" onclick={() => (sureToRemove = '')}>Keep</button>
				{:else}
					<button
						type="button"
						class="suggest"
						aria-label="Add {suggest}"
						onclick={() => onAddItem(suggest)}
					>
						<!-- Only drawings that exist: typing must not pay for everything ever bought -->
						<UiDrawing name={suggest} savedOnly />
						<span class="name">{suggest}</span>
					</button>
					<button
						type="button"
						class="grid h-11 w-11 flex-none place-items-center rounded-full text-[#5d6785] hover:bg-[#e5eeff]"
						aria-label="Forget {suggest}"
						onclick={() => (sureToRemove = suggest)}
					>
						<IconClose classes="h-5 w-5" />
					</button>
				{/if}
			</li>
		{/each}
	</ul>
{/if}

<style>
	.sheet {
		position: absolute;
		inset: calc(100% + 0.5rem) 0 auto;
		max-height: min(19rem, 45dvh);
		padding: 0.5rem 0.75rem;
		overflow-y: auto;
	}
	.suggest {
		--drawing: 3rem;
		display: flex;
		flex: 1;
		align-items: center;
		gap: 0.75rem;
		min-width: 0;
		padding: 0.25rem;
		border-radius: 0.75rem;
		font:
			500 1rem/1.2 system-ui,
			sans-serif;
		text-align: left;
	}
	.name {
		min-width: 0;
		overflow-wrap: anywhere;
	}
</style>
