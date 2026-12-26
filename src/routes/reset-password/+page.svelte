<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { confirmPasswordReset } from 'firebase/auth';
	import { authMessage } from '$lib/auth';
	import { firebaseAuth } from '$lib/firebase';
	import IconLoadingCircle from '@components/icons/icon-loading-circle.svelte';
	import UiAuthLabel from '@components/UiAuthLabel.svelte';

	let newPassword = $state('');
	let error = $state('');
	let loading = $state(false);

	async function resetPassword(event: Event) {
		event.preventDefault();
		const oobCode = page.url.searchParams.get('oobCode');
		if (!oobCode) {
			error = 'This reset link is incomplete. Ask for a new one from the login page.';
			return;
		}
		error = '';
		loading = true;
		try {
			await confirmPasswordReset(firebaseAuth, oobCode, newPassword);
			goto('/login');
		} catch (cause) {
			error = authMessage(cause);
		} finally {
			loading = false;
		}
	}
</script>

<UiAuthLabel title="Pick a new password">
	<form onsubmit={resetPassword} class="mt-5 grid gap-3">
		<label>
			<b>New password</b>
			<input
				bind:value={newPassword}
				required
				minlength="6"
				type="password"
				name="new-password"
				placeholder="At least 6 characters"
				autocomplete="new-password"
				class="field"
			/>
		</label>
		<p role="alert" class="error empty:hidden">{error}</p>
		<button type="submit" class="btn mt-1 min-h-12 text-lg" disabled={loading}>
			Save password
			{#if loading}<IconLoadingCircle classes="h-5 w-5" />{/if}
		</button>
	</form>
	<p class="mt-4 text-center"><a href="/login" class="link">Back to login</a></p>
</UiAuthLabel>
