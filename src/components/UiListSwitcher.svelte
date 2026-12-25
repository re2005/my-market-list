<script lang="ts">
	import { currentList, currentUid, lists } from '$lib/store';
</script>

<!-- One fruit per list, so the colour of the screen always tells you whose list you are changing -->
<nav
	id="lists"
	aria-label="Lists"
	class="-mx-4 flex items-center gap-2 overflow-x-auto px-4 py-1.5 sm:flex-wrap"
>
	{#each $lists as { uid, email, fruit } (uid)}
		<button
			type="button"
			onclick={(event) => {
				currentUid.set(uid);
				event.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest' });
			}}
			aria-current={$currentList?.uid === uid ? 'true' : undefined}
			title={email}
			class="chip"
		>
			<span
				class="fruit"
				style="background: radial-gradient(circle at 35% 28%, {fruit.light}, {fruit.skin} 50%, {fruit.shade})"
			></span>
			<span class="max-w-36 truncate">{email ?? 'My list'}</span>
		</button>
	{/each}
</nav>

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
