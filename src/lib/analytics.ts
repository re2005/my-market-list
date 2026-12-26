import { firebaseApp } from '$lib/firebase';

let started = false;

export async function countVisits(on: boolean) {
	if (!on && !started) return;
	const { getAnalytics, isSupported, setAnalyticsCollectionEnabled } =
		await import('firebase/analytics');
	if (!(await isSupported())) return;
	started = true;
	setAnalyticsCollectionEnabled(getAnalytics(firebaseApp), on);
}
