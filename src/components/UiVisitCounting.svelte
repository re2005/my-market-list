<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { countVisits } from '$lib/analytics';

	// Analytics sets cookies, which need a yes first
	let choice = $state<string | null>();
	onMount(() => {
		try {
			choice = localStorage.getItem('count-visits');
		} catch {
			// A browser that cannot keep the answer is not asked
		}
	});

	function choose(answer: 'yes' | 'no') {
		choice = answer;
		localStorage.setItem('count-visits', answer);
	}

	// Analytics records page addresses. A share link holds an email address and a reset link a
	// secret code, so it stays off there.
	$effect(() => {
		countVisits(choice === 'yes' && !page.url.search).catch((error) =>
			console.error('Error starting Analytics:', error)
		);
	});
</script>

{#if choice !== undefined}
	<div class="label flex flex-wrap items-center justify-center gap-x-4 px-5 text-sm">
		{#if choice === null}
			<p class="pt-2 text-center">May we count your visits with Google Analytics?</p>
			<button type="button" class="link min-h-11 px-2" onclick={() => choose('yes')}>Yes</button>
			<button type="button" class="link min-h-11 px-2" onclick={() => choose('no')}>No</button>
		{:else}
			<p>Your visits are {choice === 'yes' ? '' : 'not '}counted.</p>
			<button
				type="button"
				class="link min-h-11 px-2"
				onclick={() => choose(choice === 'yes' ? 'no' : 'yes')}
			>
				{choice === 'yes' ? 'Stop' : 'Allow'}
			</button>
		{/if}
	</div>
{/if}
