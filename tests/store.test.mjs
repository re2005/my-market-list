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

const paths = () => listeners.map(({ path }) => path).sort();
const send = (path, value) => listeners.find((listener) => listener.path === path).send(value);

beforeEach(() => {
	logIn(null);
	writes = {};
});

test('only your own data and invites are loaded', () => {
	logIn('me');
	assert.deepEqual(paths(), ['me', 'me/friends', 'sharedLists/me']);
	send('sharedLists/me', { ana: 'ana@example.com' });
	assert.deepEqual(get(store.listInvites), { ana: 'ana@example.com' });
});

test('accepting an invite adds the friend and removes only that invite', () => {
	logIn('me');
	store.confirmFriend({ ana: 'ana@example.com' });
	assert.deepEqual(writes, { 'me/friends/ana': 'ana@example.com', 'sharedLists/me/ana': null });
});

test('logging out stops every listener and leaves no data behind', () => {
	logIn('me');
	send('me', { list: { a: 'Milk' }, list_suggest: { Milk: { value: 'Milk', amount: 1 } } });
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
	assert.deepEqual(paths(), ['me', 'me/friends', 'sharedLists/me']);
});

test('changing account without logging out drops the first account', () => {
	logIn('me');
	send('me/friends', { ana: 'ana@example.com' });
	send('sharedLists/me', { bob: 'bob@example.com' });
	logIn('you');
	assert.deepEqual(paths(), ['sharedLists/you', 'you', 'you/friends']);
	assert.equal(get(store.listFriends), null);
	assert.equal(get(store.listInvites), null);
});
