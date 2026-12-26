<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import {
		addFriend,
		confirmFriend,
		confirmListInvite,
		extraLists,
		listInvites,
		user
	} from '$lib/store';
	import { isValidEmail } from '$lib/auth';

	// Someone else's share link: ?friend=uid;email or ?friend=uid/lists/id;email
	const friend = $derived.by(() => {
		const [uid, email, ...rest] = page.url.searchParams.get('friend')?.split(';') ?? [];
		const own = uid === $user?.uid || uid?.startsWith(`${$user?.uid}/`);
		return !rest.length && uid && !own && isValidEmail(email ?? '') ? { uid, email } : null;
	});
	const invites = $derived(Object.entries($listInvites ?? {}));
	const extraInvites = $derived(
		Object.entries($extraLists ?? {}).flatMap(([listId, list]) =>
			Object.entries(list.invites ?? {}).map(([uid, email]) => ({
				listId,
				uid,
				email,
				name: list.name ?? 'List'
			}))
		)
	);

	function connect() {
		if (friend) addFriend(friend.uid, friend.email);
		goto('/');
	}
</script>

{#if friend}
	<section class="label-scallop text-center">
		<h2 class="break-words text-2xl font-black leading-tight">Connect with {friend.email}?</h2>
		<p class="mt-1 text-balance">
			{#if friend.uid.includes('/')}
				You’ll get a request to join their list. They need to accept it first.
			{:else}
				Their list joins yours up top. They get a request to add your list too.
			{/if}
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

{#each extraInvites as { listId, uid, email, name } (`${listId}/${uid}`)}
	<section class="label flex flex-wrap items-center justify-between gap-3 px-6 py-4">
		<p class="min-w-0 break-words"><b>{email}</b> wants to join <b>{name}</b>.</p>
		<button type="button" onclick={() => confirmListInvite(listId, uid, email)} class="btn">
			Add them
		</button>
	</section>
{/each}
