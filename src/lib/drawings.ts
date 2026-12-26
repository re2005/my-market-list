import { get as storeGet } from 'svelte/store';
import { get, ref } from 'firebase/database';
import { firebaseAuth, firebaseDatabase } from '$lib/firebase';
import { MAX_NAME, drawingKey, iconPath, namePath } from '$lib/drawing';
import { currentUid } from '$lib/store';

const drawings = new Map<string, Promise<string | null>>();
// One at a time, or opening a long list for the first time runs into Claude's rate limit
let queue: Promise<unknown> = Promise.resolve();
let stopped = false;

const language = () => /^[a-z]{2,3}/.exec(navigator.language)?.[0] ?? 'en';
const keyOf = (uid: string, name: string) => `${uid}/${drawingKey(name)}`;

async function read(path: string): Promise<string | null> {
	return (await get(ref(firebaseDatabase, path))).val();
}

async function fromLibrary(name: string) {
	const product = await read(namePath(language(), name));
	return product && read(iconPath(product));
}

async function draw(name: string) {
	if (stopped) return null;
	const response = await fetch('/api/drawing', {
		method: 'POST',
		headers: {
			authorization: `Bearer ${await firebaseAuth.currentUser?.getIdToken()}`,
			'content-type': 'application/json'
		},
		body: JSON.stringify({ name, language: language() })
	});
	if (response.ok) return response.text();
	// 502 is one failed drawing. Anything else would fail for the next one too.
	stopped = response.status !== 502;
	return null;
}

async function load(uid: string, name: string) {
	// If the library cannot be read this fails, so nothing is paid for that nobody could see
	const svg = await fromLibrary(name);
	if (svg) return svg;

	const drawn = queue.then(() => {
		if (storeGet(currentUid) === uid) return draw(name);
		// The list was closed while this waited. Opening it again asks again.
		drawings.delete(keyOf(uid, name));
		return null;
	});
	queue = drawn.catch(() => {});
	return drawn;
}

// The icon from the shared library, made first if it is not in there yet.
// A failed one is tried again after a reload.
export function drawingFor(uid: string, name: string) {
	if (name.length > MAX_NAME) return undefined;
	const key = keyOf(uid, name);
	if (!drawings.has(key)) {
		drawings.set(
			key,
			load(uid, name).catch((error) => {
				console.error('Error loading drawing:', error);
				return null;
			})
		);
	}
	return drawings.get(key);
}

// The icon if the library has it, without making a new one
export async function savedDrawing(uid: string, name: string) {
	if (name.length > MAX_NAME) return null;
	const key = keyOf(uid, name);
	if (!drawings.has(key)) {
		const svg = await fromLibrary(name).catch(() => null);
		if (!svg) return null;
		drawings.set(key, Promise.resolve(svg));
	}
	return drawings.get(key);
}
