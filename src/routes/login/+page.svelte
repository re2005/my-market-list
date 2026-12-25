<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { user } from '$lib/store';
	import UiLogin from '@components/UiLogin.svelte';

	$effect(() => {
		if ($user) goto(`/${page.url.search}`);
	});
</script>

<UiLogin />
