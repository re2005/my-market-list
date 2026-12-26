<script lang="ts">
	import { addItem, listSuggest } from '$lib/store';
	import UiSuggestList from './UiSuggestList.svelte';
	import IconClose from './icons/icon-close.svelte';

	let inputValue = $state('');
	let input: HTMLInputElement;

	const onAddItem = (item: string) => {
		inputValue = '';
		// Focusing a field that already has focus makes iOS drop what you type next
		if (document.activeElement !== input) input.focus();
		if (item.trim()) addItem(item.trim());
	};

	const handleSubmit = (event: Event) => {
		event.preventDefault();
		onAddItem(inputValue);
	};
</script>

<div class="composer">
	<form onsubmit={handleSubmit} class="label flex items-center gap-1 p-1.5 pl-5">
		<label for="item" class="sr-only">What do you need?</label>
		<input
			bind:this={input}
			bind:value={inputValue}
			required
			name="item"
			id="item"
			placeholder="What do you need?"
			autocomplete="off"
			enterkeyhint="done"
			class="min-w-0 flex-1 bg-transparent py-2 text-xl font-bold placeholder:font-normal placeholder:text-[#5d6785]"
		/>
		{#if inputValue}
			<button
				type="button"
				aria-label="Clear"
				class="grid h-11 w-11 flex-none place-items-center rounded-full hover:bg-[#e5eeff]"
				onclick={() => {
					inputValue = '';
					input.focus();
				}}
			>
				<IconClose classes="h-5 w-5" />
			</button>
		{/if}
		<button type="submit" id="add-item" class="btn min-h-12 flex-none px-6 text-lg">Add</button>
	</form>

	<UiSuggestList suggestsList={$listSuggest} item={inputValue} {onAddItem} />
</div>

<style>
	.composer {
		position: sticky;
		top: max(0.75rem, env(safe-area-inset-top));
		z-index: 10;
		/* Leaves the crown of the fruit in sight */
		margin-top: 1.5rem;
	}
	.label {
		border-radius: 999px;
	}
	/* The whole label is the field, so the focus ring goes around it */
	.label:has(input:focus-visible) {
		box-shadow: 0 0 0 3px var(--blue);
	}
	input:focus-visible {
		outline: none;
		box-shadow: none;
	}
</style>
