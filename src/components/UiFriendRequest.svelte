<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { addFriend, confirmFriend, listInvites, user } from '$lib/store';
	import { isValidEmail } from '$lib/auth';

	// Someone else's share link: ?friend=uid;email
	const friend = $derived.by(() => {
		const [uid, email, ...rest] = page.url.searchParams.get('friend')?.split(';') ?? [];
		return !rest.length && uid !== $user?.uid && isValidEmail(email ?? '') ? { uid, email } : null;
	});
	const invites = $derived(Object.entries($listInvites?.[$user?.uid ?? ''] ?? {}));

	function connect() {
		if (friend) addFriend(friend.uid, friend.email);
		goto('/');
	}
</script>

{#if friend}
	<section class="label-scallop text-center">
		<h2 class="break-words text-2xl font-black leading-tight">Connect with {friend.email}?</h2>
		<p class="mt-1 text-balance">
			Their list joins yours up top. They get a request to add your list too.
		</p>
		<div class="mt-4 flex flex-wrap justify-center gap-2">
			<button type="button" onclick={connect} class="btn">Connect</button>
			<button type="button" onclick={() => goto('/')} class="btn btn-quiet">Not now</button>
		</div>
	</section>
{/if}

{#each invites as [uid, email] (uid)}
	<section class="label flex flex-wrap items-center justify-between gap-3 px-6 py-4">
		<p class="min-w-0 break-words"><b>{email}</b> connected with your list.</p>
		<button type="button" onclick={() => confirmFriend({ [uid]: email })} class="btn">
			Add their list
		</button>
	</section>
{/each}
