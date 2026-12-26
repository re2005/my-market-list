<script lang="ts">
	import { tick } from 'svelte';
	import IconClose from './icons/icon-close.svelte';
	import { createList, currentList, currentUid, lists } from '$lib/store';

	let nav: HTMLElement;
	let newButton: HTMLButtonElement;
	let input: HTMLInputElement | undefined = $state();
	let naming = $state(false);
	let failed = $state(false);
	let name = $state('');

	// Also when it was opened by making it, or because it was open last time
	const openUid = $derived($currentList?.uid);
	$effect(() => {
		if (openUid)
			nav.querySelector('[aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
	});

	async function startNaming() {
		naming = true;
		await tick();
		input?.focus();
	}

	function stopNaming() {
		naming = failed = false;
		newButton.focus();
	}

	async function create(event: SubmitEvent) {
		event.preventDefault();
		if (!name.trim()) return;
		naming = failed = false;
		document.getElementById('item')?.focus();
		try {
			await createList(name.trim());
			name = '';
		} catch (error) {
			console.error('Error making list:', error);
			naming = failed = true;
		}
	}
</script>

<!-- One fruit per list, so the colour of the screen always tells you whose list you are changing -->
<nav
	bind:this={nav}
	id="lists"
	aria-label="Lists"
	class="-mx-4 flex items-center gap-2 overflow-x-auto px-4 py-1.5 sm:flex-wrap"
>
	{#each $lists as { uid, name, email, fruit } (uid)}
		<button
			type="button"
			onclick={() => currentUid.set(uid)}
			aria-current={$currentList?.uid === uid ? 'true' : undefined}
			title={name ?? email}
			class="chip"
		>
			<span
				class="fruit"
				style="background: radial-gradient(circle at 35% 28%, {fruit.light}, {fruit.skin} 50%, {fruit.shade})"
			></span>
			<span class="max-w-36 truncate">{name ?? email ?? 'My list'}</span>
		</button>
	{/each}
	<button
		bind:this={newButton}
		type="button"
		class="chip"
		aria-expanded={naming}
		onclick={startNaming}
	>
		<span class="plus" aria-hidden="true">+</span>
		New list
	</button>
</nav>
{#if naming}
	<!-- Not in the row above: on a phone it would run off the screen -->
	<form class="label mt-2 flex items-center gap-1 p-1.5 pl-5" onsubmit={create}>
		<input
			bind:this={input}
			bind:value={name}
			aria-label="Name of the new list"
			placeholder="Name, like BBQ"
			required
			maxlength="30"
			autocomplete="off"
			enterkeyhint="done"
			class="min-w-0 flex-1 bg-transparent py-2 font-bold placeholder:font-normal placeholder:text-[#5d6785]"
			onkeydown={(event) => event.key === 'Escape' && stopNaming()}
		/>
		<button
			type="button"
			aria-label="Cancel"
			class="grid h-11 w-11 flex-none place-items-center rounded-full hover:bg-[#e5eeff]"
			onclick={stopNaming}
		>
			<IconClose classes="h-5 w-5" />
		</button>
		<button type="submit" class="btn flex-none">Create</button>
	</form>
{/if}
{#if failed}
	<p role="alert" class="label error mt-2 px-5 py-2">That list could not be saved. Try again.</p>
{/if}

<style>
	nav {
		scrollbar-width: none;
		scroll-behavior: smooth;
	}
	.chip {
		display: flex;
		flex: none;
		align-items: center;
		gap: 0.5rem;
		min-height: 2.75rem;
		padding: 0.25rem 1rem 0.25rem 0.35rem;
		border-radius: 999px;
		font-weight: 700;
		color: var(--sky-ink);
		transition: background-color 0.2s;
	}
	.chip:hover {
		background: rgb(255 255 255 / 0.45);
	}
	.chip[aria-current] {
		color: var(--ink);
		background: #fff;
		box-shadow: 0 2px 3px rgb(20 10 40 / 0.25);
	}
	.plus {
		display: grid;
		place-items: center;
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 50%;
		padding-bottom: 0.25rem;
		font-size: 1.5rem;
		line-height: 1;
		background: rgb(255 255 255 / 0.6);
	}
	/* The whole label is the field, so the focus ring goes around it */
	form:has(input:focus-visible) {
		box-shadow: 0 0 0 3px var(--blue);
	}
	input:focus-visible {
		outline: none;
		box-shadow: none;
	}
	.fruit {
		position: relative;
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 50%;
	}
	.fruit::after {
		content: '';
		position: absolute;
		top: -0.2rem;
		left: 50%;
		width: 0.8rem;
		height: 0.45rem;
		border-radius: 0 100% 0 100%;
		background: #2f7d32;
	}
</style>
