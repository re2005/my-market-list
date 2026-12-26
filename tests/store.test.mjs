import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { beforeEach, test } from 'node:test';
import { get } from 'svelte/store';

// Stand-in for Firebase that records what is listened to and written
let listeners = [];
let writes = {};
let logIn;
globalThis.fakeFirebase = {
	firebaseAuth: {},
	firebaseDatabase: {},
	ref: (_, path) => path,
	child: (parent, path) => `${parent}/${path}`,
	push: (parent) => `${parent}/new`,
	set: async (path, value) => void (writes[path] = value),
	remove: async (path) => void (writes[path] = null),
	onValue: (path, callback) => {
		const listener = { path, send: (value) => callback({ val: () => value }) };
		listeners.push(listener);
		return () => (listeners = listeners.filter((other) => other !== listener));
	},
	onAuthStateChanged: (_, callback) => (logIn = (uid) => callback(uid ? { uid } : null))
};
const stub = `data:text/javascript,export const { ${Object.keys(globalThis.fakeFirebase)} } = globalThis.fakeFirebase`;
registerHooks({
	resolve: (specifier, context, next) => {
		if (/^(\$lib\/)?firebase/.test(specifier)) return { url: stub, shortCircuit: true };
		const local = specifier.replace(/^\$lib\/(.*)/, '../src/lib/$1.ts');
		return next(local === specifier ? specifier : new URL(local, import.meta.url).href, context);
	}
});
const store = await import('../src/lib/store.ts');

// Everything the app may load for a person, never their whole record
const own = (uid) =>
	[`${uid}/friends`, `${uid}/list`, `${uid}/list_suggest`, `sharedLists/${uid}`].sort();
const paths = () => listeners.map(({ path }) => path).sort();
const send = (path, value) => listeners.find((listener) => listener.path === path).send(value);

beforeEach(() => {
	logIn(null);
	writes = {};
});

test('only your own data and invites are loaded', () => {
	logIn('me');
	assert.deepEqual(paths(), own('me'));
	send('sharedLists/me', { ana: 'ana@example.com' });
	assert.deepEqual(get(store.listInvites), { ana: 'ana@example.com' });
});

test('opening a friend’s list does not load who their friends are', () => {
	logIn('me');
	store.currentUid.set('ana');
	assert.deepEqual(
		paths().filter((path) => path.startsWith('ana')),
		['ana/list', 'ana/list_suggest']
	);
});

test('a list shows once both its items and suggestions are in', () => {
	logIn('me');
	send('me/list', { a: 'Milk' });
	assert.equal(get(store.loadingList), true);
	send('me/list_suggest', null);
	assert.equal(get(store.loadingList), false);

	// A list without data must not keep showing the previous one
	store.currentUid.set('ana');
	assert.equal(get(store.loadingList), true);
	send('ana/list_suggest', null);
	send('ana/list', null);
	assert.equal(get(store.loadingList), false);
	assert.equal(get(store.list), null);
});

test('accepting an invite adds the friend and removes only that invite', () => {
	logIn('me');
	store.confirmFriend({ ana: 'ana@example.com' });
	assert.deepEqual(writes, { 'me/friends/ana': 'ana@example.com', 'sharedLists/me/ana': null });
});

test('logging out stops every listener and leaves no data behind', () => {
	logIn('me');
	send('me/list', { a: 'Milk' });
	send('me/list_suggest', { Milk: { value: 'Milk', amount: 1 } });
	send('me/friends', { ana: 'ana@example.com' });
	send('sharedLists/me', { bob: 'bob@example.com' });
	logIn(null);
	assert.deepEqual(paths(), []);
	for (const name of ['user', 'currentUid', 'list', 'listSuggest', 'listFriends', 'listInvites'])
		assert.equal(get(store[name]), null, name);
});

test('logging back in as the same person loads everything again', () => {
	logIn('me');
	logIn(null);
	logIn('me');
	assert.deepEqual(paths(), own('me'));
});

test('changing account without logging out drops the first account', () => {
	logIn('me');
	send('me/friends', { ana: 'ana@example.com' });
	send('sharedLists/me', { bob: 'bob@example.com' });
	logIn('you');
	assert.deepEqual(paths(), own('you'));
	assert.equal(get(store.listFriends), null);
	assert.equal(get(store.listInvites), null);
});

test('the app opens on the list you had open last, for each person', (t) => {
	const saved = new Map();
	globalThis.localStorage = {
		getItem: (key) => saved.get(key) ?? null,
		setItem: (key, value) => saved.set(key, value)
	};
	t.after(() => delete globalThis.localStorage);

	logIn('me');
	send('me/friends', { ana: 'ana@example.com' });
	store.currentUid.set('ana');
	logIn(null);
	logIn('you');
	assert.equal(get(store.currentUid), 'you');
	logIn('me');
	assert.equal(get(store.currentUid), 'ana');
	send('me/friends', { ana: 'ana@example.com' });
	assert.equal(get(store.currentUid), 'ana');

	// Ana is no longer connected, so there is nothing to show there
	send('me/friends', null);
	assert.equal(get(store.currentUid), 'me');
});

test('the app still opens when the browser keeps nothing', (t) => {
	const refuse = () => {
		throw new Error('SecurityError');
	};
	globalThis.localStorage = { getItem: refuse, setItem: refuse };
	t.after(() => delete globalThis.localStorage);
	logIn('me');
	assert.equal(get(store.currentUid), 'me');
	assert.equal(get(store.loading), false);
});
