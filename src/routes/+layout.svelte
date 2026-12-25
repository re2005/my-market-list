<script lang="ts">
	import '../app.css';
	import UiFooter from '@components/UiFooter.svelte';
	import UiFruit from '@components/UiFruit.svelte';
	import UiHeader from '@components/UiHeader.svelte';
	import { onDestroy, onMount, type Snippet } from 'svelte';

	let { children, data } = $props<{ children: Snippet; data: { buildNumber: string | null } }>();
	const buildNumber = $derived.by(() => data?.buildNumber ?? null);

	let refreshInterval: ReturnType<typeof setInterval> | undefined;
	let registrationUpdateInterval: ReturnType<typeof setInterval> | undefined;

	onMount(async () => {
		if (!('serviceWorker' in navigator)) {
			return;
		}

		try {
			const { registerSW } = await import('virtual:pwa-register');
			const updateServiceWorker = registerSW({
				immediate: true,
				onNeedRefresh() {
					void updateServiceWorker()
						.then(() => {
							window.location.reload();
						})
						.catch((error) => {
							console.error('Service worker refresh failed', error);
						});
				},
				onRegisteredSW(_swUrl, registration) {
					if (!registration) {
						return;
					}

					const hourInMs = 60 * 60 * 1000;
					registrationUpdateInterval = setInterval(() => {
						void registration.update().catch((error) => {
							console.error('Service worker registration update failed', error);
						});
					}, hourInMs);
				},
				onRegisterError(error) {
					console.error('Service worker registration failed', error);
				}
			});

			refreshInterval = setInterval(
				() => {
					void updateServiceWorker().catch((error) => {
						console.error('Periodic service worker update failed', error);
					});
				},
				15 * 60 * 1000
			);
		} catch (error) {
			console.error('Failed to load service worker registration helper', error);
		}
	});

	onDestroy(() => {
		const clear = (interval?: ReturnType<typeof setInterval>) => {
			if (interval) {
				clearInterval(interval);
			}
		};

		clear(refreshInterval);
		clear(registrationUpdateInterval);

		refreshInterval = undefined;
		registrationUpdateInterval = undefined;
	});
</script>

<svelte:head>
	<title>My Market List</title>
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link
		href="https://fonts.googleapis.com/css2?family=Anybody:wdth,wght@75..150,700..900&family=Sansita:ital,wght@0,400;0,700;0,900;1,900&display=swap"
		rel="stylesheet"
	/>
</svelte:head>

<UiFruit />
<!-- Clipped because stickers in mid-air reach past the edge and would widen the page -->
<div class="relative flex min-h-dvh flex-col overflow-x-clip">
	<UiHeader />
	<main class="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4">
		{@render children()}
	</main>
	<UiFooter {buildNumber} />
</div>
