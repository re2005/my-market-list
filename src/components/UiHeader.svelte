<script lang="ts">
	import { user } from '$lib/store';
	import UiQrCode from './UiQrCode.svelte';
</script>

<header class="mx-auto flex w-full max-w-2xl items-center gap-2 px-4 pb-2 pt-4">
	<a href="/" class="flex min-w-0 items-center gap-2 rounded-full pr-2" class:mx-auto={!$user}>
		<img
			src="/my-market-list-logo.svg"
			alt=""
			class="h-12 w-12 -rotate-6 rounded-full bg-white p-0.5 shadow"
			width="48"
			height="48"
		/>
		<span
			class="brand text-[1.35rem] min-[360px]:whitespace-nowrap font-black italic leading-none sm:text-3xl"
			>My Market List</span
		>
	</a>
	{#if $user}<UiQrCode />{/if}
</header>

<style>
	.brand {
		color: var(--sky-ink);
		transition: color 0.6s;
	}
</style>
