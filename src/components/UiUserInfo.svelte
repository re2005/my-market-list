<script lang="ts">
	import { user, currentList, currentUid, deleteList, removeFriend } from '$lib/store';
	import { logout } from '$lib/auth';

	let sureToRemove = $state('');

	async function disconnect(uid: string) {
		await removeFriend(uid);
		currentUid.set($user!.uid);
	}
</script>

<section class="label mt-10 grid gap-3 px-6 py-4">
	{#if $currentList?.email || $currentList?.name}
		{@const { uid, name, email } = $currentList}
		<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
			{#if sureToRemove === uid}
				<p class="min-w-0 break-words">
					{#if name}
						Delete <b>{name}</b> and everything on it? This can’t be undone.
					{:else}
						Disconnect <b>{email}</b>? You’ll need a new link to come back.
					{/if}
				</p>
				<div class="flex gap-2">
					<button
						type="button"
						class="btn btn-quiet"
						onclick={() => (name ? deleteList(uid) : disconnect(uid))}
					>
						{name ? 'Delete' : 'Disconnect'}
					</button>
					<button type="button" class="btn" onclick={() => (sureToRemove = '')}>Keep</button>
				</div>
			{:else}
				<p class="min-w-0 break-words">
					{#if name}Only you can see this list.{:else}This is <b>{email}</b>’s list.{/if}
				</p>
				<button type="button" class="link min-h-11" onclick={() => (sureToRemove = uid)}>
					{name ? 'Delete list' : 'Disconnect'}
				</button>
			{/if}
		</div>
		<hr class="border-[#dfe6f5]" />
	{/if}
	<div class="flex flex-wrap items-center justify-between gap-x-4">
		<p class="min-w-0 break-words">Logged in as <b>{$user?.email}</b></p>
		<button type="button" class="link min-h-11" onclick={logout}>Log out</button>
	</div>
</section>
