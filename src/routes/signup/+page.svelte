<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { user } from '$lib/store';
	import UiSignUp from '@components/UiSignUp.svelte';

	$effect(() => {
		if ($user) goto(`/${page.url.search}`);
	});
</script>

<UiSignUp />
