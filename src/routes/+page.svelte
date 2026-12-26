<script lang="ts">
	import { user, loading } from '$lib/store';
	import UiFriendRequest from '@components/UiFriendRequest.svelte';
	import UiItemInput from '@components/UiItemInput.svelte';
	import UiList from '@components/UiList.svelte';
	import UiListSwitcher from '@components/UiListSwitcher.svelte';
	import UiSignUp from '@components/UiSignUp.svelte';
	import UiUserInfo from '@components/UiUserInfo.svelte';
</script>

{#if $loading}
	<p role="status" class="label mx-auto mt-24 px-5 py-2">Getting your lists…</p>
{:else if $user}
	<h1 class="sr-only">My Market List</h1>
	<UiListSwitcher />
	<UiItemInput />
	<UiFriendRequest />
	<UiList />
	<UiUserInfo />
{:else}
	<UiSignUp />
{/if}
