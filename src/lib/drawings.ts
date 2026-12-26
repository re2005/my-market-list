import { get as storeGet } from 'svelte/store';
import { get, ref, set, type DatabaseReference } from 'firebase/database';
import { firebaseAuth, firebaseDatabase } from '$lib/firebase';
import { MAX_NAME, drawingKey, imageUrl } from '$lib/drawing';
import { currentUid } from '$lib/store';

const drawings = new Map<string, Promise<string | null>>();
// One at a time, or opening a long list for the first time runs into Claude's rate limit
let queue: Promise<unknown> = Promise.resolve();
let stopped = false;

async function draw(saved: DatabaseReference, name: string) {
	if (stopped) return null;
	// Fails here, before anything is paid for, if the drawing could not be saved
	await set(saved, '');

	const response = await fetch('/api/drawing', {
		method: 'POST',
		headers: {
			authorization: `Bearer ${await firebaseAuth.currentUser?.getIdToken()}`,
			'content-type': 'application/json'
		},
		body: JSON.stringify({ name })
	});
	if (!response.ok) {
		// 502 is one failed drawing. Anything else would fail for the next one too.
		stopped = response.status !== 502;
		return null;
	}

	const svg = await response.text();
	const image = new Image();
	image.src = imageUrl(svg);
	await image.decode(); // A broken drawing must not be saved
	await set(saved, svg);
	return svg;
}

async function load(uid: string, path: string, name: string) {
	const saved = ref(firebaseDatabase, path);
	const svg = (await get(saved)).val();
	if (svg) return svg as string;

	const drawn = queue.then(() => {
		if (storeGet(currentUid) === uid) return draw(saved, name);
		// The list was closed while this waited. Opening it again asks again.
		drawings.delete(path);
		return null;
	});
	queue = drawn.catch(() => {});
	return drawn;
}

const pathOf = (uid: string, name: string) => `${uid}/drawings/${drawingKey(name)}`;

// Drawings are kept next to the list, so everyone who shares it sees the same ones.
// A failed one is tried again after a reload.
export function drawingFor(uid: string, name: string) {
	if (name.length > MAX_NAME) return undefined;
	const path = pathOf(uid, name);
	if (!drawings.has(path)) {
		drawings.set(
			path,
			load(uid, path, name).catch((error) => {
				console.error('Error loading drawing:', error);
				return null;
			})
		);
	}
	return drawings.get(path);
}

// The drawing if there is one, without making a new one
export async function savedDrawing(uid: string, name: string) {
	if (name.length > MAX_NAME) return null;
	const path = pathOf(uid, name);
	if (!drawings.has(path)) {
		const saved = await get(ref(firebaseDatabase, path)).catch(() => null);
		const svg: string | undefined = saved?.val();
		if (!svg) return null;
		drawings.set(path, Promise.resolve(svg));
	}
	return drawings.get(path);
}
