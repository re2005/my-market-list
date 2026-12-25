<script lang="ts">
	import { page } from '$app/state';
	import { authMessage, signUp } from '$lib/auth';
	import IconLoadingCircle from './icons/icon-loading-circle.svelte';
	import UiAuthLabel from './UiAuthLabel.svelte';

	let email = $state('');
	let password = $state('');
	let error = $state('');
	let loading = $state(false);

	async function handleForm(event: Event) {
		event.preventDefault();
		error = '';
		loading = true;
		try {
			await signUp(email, password);
		} catch (cause) {
			error = authMessage(cause);
		} finally {
			loading = false;
		}
	}
</script>

<UiAuthLabel title="Start your list">
	<form onsubmit={handleForm} class="mt-5 grid gap-3">
		<label>
			<b>Email</b>
			<input
				bind:value={email}
				required
				type="email"
				name="email"
				placeholder="you@example.com"
				autocomplete="email"
				class="field"
			/>
		</label>
		<label>
			<b>Password</b>
			<input
				bind:value={password}
				required
				minlength="6"
				type="password"
				name="password"
				placeholder="At least 6 characters"
				autocomplete="new-password"
				class="field"
			/>
		</label>
		<p role="alert" class="error empty:hidden">{error}</p>
		<button type="submit" class="btn mt-1 min-h-12 text-lg" disabled={loading}>
			Sign up
			{#if loading}<IconLoadingCircle classes="h-5 w-5" />{/if}
		</button>
	</form>
	<p class="mt-4 text-center">
		Have an account? <a href="/login{page.url.search}" class="link">Log in</a>
	</p>
</UiAuthLabel>
