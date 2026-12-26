<script lang="ts">
	import {
		user,
		currentList,
		currentUid,
		deleteList,
		extraLists,
		leaveList,
		removeFriend,
		removeListGuest
	} from '$lib/store';
	import { logout } from '$lib/auth';

	let sureToRemove = $state('');
	const ownExtra = $derived(!!$currentUid?.startsWith(`${$user?.uid}/lists/`));
	const extraId = $derived(ownExtra ? $currentUid!.split('/')[2] : '');
	const guests = $derived(Object.entries($extraLists?.[extraId]?.friends ?? {}));

	async function disconnect(uid: string) {
		await removeFriend(uid);
		currentUid.set($user!.uid);
	}

	async function leave(uid: string) {
		await leaveList(uid);
		currentUid.set($user!.uid);
	}

	async function dropGuest(uid: string) {
		await removeListGuest(extraId, uid);
		sureToRemove = '';
	}
</script>

<section class="label mt-10 grid gap-3 px-6 py-4">
	{#if $currentList?.email || $currentList?.name}
		{@const { uid, name, email } = $currentList}
		<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
			{#if sureToRemove === uid}
				<p class="min-w-0 break-words">
					{#if ownExtra}
						Delete <b>{name}</b> and everything on it? This can’t be undone.
					{:else if name}
						Leave <b>{name}</b>? You’ll need a new link to come back.
					{:else}
						Disconnect <b>{email}</b>? You’ll need a new link to come back.
					{/if}
				</p>
				<div class="flex gap-2">
					<button
						type="button"
						class="btn btn-quiet"
						onclick={() => (ownExtra ? deleteList(uid) : name ? leave(uid) : disconnect(uid))}
					>
						{ownExtra ? 'Delete' : name ? 'Leave' : 'Disconnect'}
					</button>
					<button type="button" class="btn" onclick={() => (sureToRemove = '')}>Keep</button>
				</div>
			{:else}
				<p class="min-w-0 break-words">
					{#if ownExtra}
						{guests.length
							? 'People on this list can add and remove items.'
							: 'Only you can see this list.'}
					{:else if name}
						This is a shared list.
					{:else}
						This is <b>{email}</b>’s list.
					{/if}
				</p>
				<button type="button" class="link min-h-11" onclick={() => (sureToRemove = uid)}>
					{ownExtra ? 'Delete list' : name ? 'Leave' : 'Disconnect'}
				</button>
			{/if}
		</div>
		{#if ownExtra && guests.length}
			<ul class="grid gap-2">
				{#each guests as [guestUid, guestEmail] (guestUid)}
					<li class="flex flex-wrap items-center justify-between gap-2">
						<p class="min-w-0 break-words"><b>{guestEmail}</b></p>
						{#if sureToRemove === guestUid}
							<div class="flex gap-2">
								<button type="button" class="btn btn-quiet" onclick={() => dropGuest(guestUid)}>
									Remove
								</button>
								<button type="button" class="btn" onclick={() => (sureToRemove = '')}>Keep</button>
							</div>
						{:else}
							<button type="button" class="link min-h-11" onclick={() => (sureToRemove = guestUid)}>
								Remove
							</button>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
		<hr class="border-[#dfe6f5]" />
	{/if}
	<div class="flex flex-wrap items-center justify-between gap-x-4">
		<p class="min-w-0 break-words">Logged in as <b>{$user?.email}</b></p>
		<button type="button" class="link min-h-11" onclick={logout}>Log out</button>
	</div>
</section>
