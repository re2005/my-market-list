<script lang="ts">
	import { page } from '$app/state';
	import { authMessage, forgotPassword, isValidEmail, login } from '$lib/auth';
	import IconLoadingCircle from './icons/icon-loading-circle.svelte';
	import UiAuthLabel from './UiAuthLabel.svelte';

	let email = $state('');
	let password = $state('');
	let error = $state('');
	let loading = $state(false);
	let resetSentTo = $state('');
	let loadingReset = $state(false);

	async function handleLogin(event: Event) {
		event.preventDefault();
		error = '';
		loading = true;
		try {
			await login(email, password);
		} catch (cause) {
			error = authMessage(cause);
		} finally {
			loading = false;
		}
	}

	async function handleForgotPassword() {
		error = '';
		if (!isValidEmail(email)) {
			error = 'Fill in your email address first, then reset your password.';
			return;
		}
		loadingReset = true;
		try {
			await forgotPassword(email);
			resetSentTo = email;
		} catch (cause) {
			error = authMessage(cause);
		} finally {
			loadingReset = false;
		}
	}
</script>

<UiAuthLabel title="Welcome back">
	<form onsubmit={handleLogin} class="mt-5 grid gap-3">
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
				type="password"
				name="password"
				autocomplete="current-password"
				class="field"
			/>
		</label>
		<p role="alert" class="error empty:hidden">{error}</p>
		<button type="submit" class="btn mt-1 min-h-12 text-lg" disabled={loading}>
			Log in
			{#if loading}<IconLoadingCircle classes="h-5 w-5" />{/if}
		</button>
	</form>

	<div class="mt-3 grid justify-items-center gap-1 text-center">
		<p role="status" class="empty:hidden">
			{#if resetSentTo}We sent a reset link to <b class="break-all">{resetSentTo}</b>.{/if}
		</p>
		{#if !resetSentTo}
			<button
				type="button"
				onclick={handleForgotPassword}
				disabled={loadingReset}
				class="link min-h-11"
			>
				{loadingReset ? 'Sending the link…' : 'Reset password'}
			</button>
		{/if}
		<p>New here? <a href="/{page.url.search}" class="link">Sign up</a></p>
	</div>
</UiAuthLabel>
