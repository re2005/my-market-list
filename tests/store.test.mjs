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
	push: (parent) => Object.assign(new String(`${parent}/new`), { key: 'new' }),
	set: async (path, value) => void (writes[path] = value),
	remove: async (path) => void (writes[path] = null),
	onValue: (path, callback) => {
		const listener = { path, send: (value) => callback({ val: () => value }) };
		listeners.push(listener);
		return () => (listeners = listeners.filter((other) => other !== listener));
	},
	onAuthStateChanged: (_, callback) =>
		(logIn = (uid) => callback(uid ? { uid, email: `${uid}@example.com` } : null))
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
	['friends', 'list', 'list_suggest', 'lists']
		.map((part) => `${uid}/${part}`)
		.concat(`sharedLists/${uid}`, `joined/${uid}`)
		.sort();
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

test('a new list opens right away and keeps its items to itself', async () => {
	logIn('me');
	await store.createList('BBQ');
	assert.deepEqual(writes, { 'me/lists/new': { name: 'BBQ' } });
	assert.equal(get(store.currentUid), 'me/lists/new');

	// Your suggestions work here too, but friends can read those, so nothing is added to them
	assert.ok(paths().includes('me/lists/new/list'));
	assert.ok(paths().includes('me/list_suggest'));
	writes = {};
	await store.addItem('Ribs');
	assert.deepEqual(writes, { 'me/lists/new/list/new': 'Ribs' });
	writes = {};
	await store.removeItem('Milk', 'list_suggest');
	assert.deepEqual(writes, { 'me/list_suggest/Milk': null });
});

test('friends keep their fruit when you make a list', () => {
	logIn('me');
	send('me/friends', { ana: 'ana@example.com' });
	const fruitOfAna = () => get(store.lists).find(({ uid }) => uid === 'ana').fruit;
	const before = fruitOfAna();
	send('me/lists', { a: { name: 'BBQ' } });
	assert.equal(fruitOfAna(), before);
	assert.deepEqual(
		get(store.lists).map(({ uid }) => uid),
		['me', 'me/lists/a', 'ana']
	);
});

test('a deleted list closes, and a main list cannot be deleted', async () => {
	logIn('me');
	send('me/lists', { a: { name: 'BBQ' } });
	store.currentUid.set('me/lists/a');
	// Friends arriving say nothing about your own lists
	send('me/friends', null);
	assert.equal(get(store.currentUid), 'me/lists/a');

	await store.deleteList('me');
	assert.deepEqual(writes, {});
	await store.deleteList('me/lists/a');
	assert.deepEqual(writes, { 'me/lists/a': null });
	send('me/lists', null);
	assert.equal(get(store.currentUid), 'me');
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
	send('me/lists', { a: { name: 'BBQ' } });
	logIn(null);
	assert.deepEqual(paths(), []);
	for (const name of [
		'user',
		'currentUid',
		'list',
		'listSuggest',
		'listFriends',
		'listInvites',
		'extraLists',
		'joinedLists'
	])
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
	send('me/friends', null);
	send('me/lists', null);
	send('joined/me', null);
	assert.equal(get(store.loading), false);
});

test('the remembered list stays put until friends and shared lists are in', (t) => {
	const saved = new Map([['last-list/me', 'ana']]);
	globalThis.localStorage = {
		getItem: (key) => saved.get(key) ?? null,
		setItem: (key, value) => saved.set(key, value)
	};
	t.after(() => delete globalThis.localStorage);

	logIn('me');
	assert.equal(get(store.loading), true);
	assert.equal(get(store.currentUid), 'ana');
	send('me/lists', { bbq: { name: 'BBQ' } });
	send('joined/me', null);
	assert.equal(get(store.currentUid), 'ana');
	assert.equal(get(store.loading), true);
	send('me/friends', { ana: 'ana@example.com' });
	assert.equal(get(store.loading), false);
	assert.equal(get(store.currentUid), 'ana');
	assert.equal(get(store.currentList)?.uid, 'ana');
});

const me = 'a'.repeat(28);
const ana = 'b'.repeat(28);

test('connecting to a shared extra list asks for that list, not the main one', async () => {
	logIn(me);
	await store.addFriend(`${ana}/lists/bbq`, 'ana@example.com');
	assert.deepEqual(writes, { [`${ana}/lists/bbq/invites/${me}`]: `${me}@example.com` });
});

test('accepting an extra-list invite grants that list only', () => {
	logIn(me);
	send(`${me}/lists`, { bbq: { name: 'BBQ' } });
	store.confirmListInvite('bbq', ana, 'ana@example.com');
	assert.deepEqual(writes, {
		[`${me}/lists/bbq/friends/${ana}`]: 'ana@example.com',
		[`joined/${ana}/${me}/bbq`]: 'BBQ',
		[`${me}/lists/bbq/invites/${ana}`]: null
	});
});

test('a shared extra list shows up and uses your own suggestions', () => {
	logIn(me);
	send(`joined/${me}`, { [ana]: { bbq: 'BBQ' } });
	assert.deepEqual(
		get(store.lists).map(({ uid, name }) => ({ uid, name })),
		[
			{ uid: me, name: null },
			{ uid: `${ana}/lists/bbq`, name: 'BBQ' }
		]
	);
	store.currentUid.set(`${ana}/lists/bbq`);
	assert.ok(paths().includes(`${ana}/lists/bbq/list`));
	assert.ok(paths().includes(`${me}/list_suggest`));
	assert.equal(paths().includes(`${ana}/list_suggest`), false);
});

test('removing a guest from an extra list drops it on their side too', async () => {
	logIn(me);
	send(`${me}/lists`, { bbq: { name: 'BBQ', friends: { [ana]: 'ana@example.com' } } });
	await store.removeListGuest('bbq', ana);
	assert.deepEqual(writes, {
		[`${me}/lists/bbq/friends/${ana}`]: null,
		[`joined/${ana}/${me}/bbq`]: null
	});
});

test('disconnecting a friend removes both sides of the link', async () => {
	logIn(me);
	await store.removeFriend(ana);
	assert.deepEqual(writes, { [`${me}/friends/${ana}`]: null, [`${ana}/friends/${me}`]: null });
});

test('leaving a shared extra list drops it for you and for the owner', async () => {
	logIn(me);
	await store.leaveList(`${ana}/lists/bbq`);
	assert.deepEqual(writes, {
		[`joined/${me}/${ana}/bbq`]: null,
		[`${ana}/lists/bbq/friends/${me}`]: null
	});
});

test('a shared extra list stays open until the owner takes it away', () => {
	logIn(me);
	send(`joined/${me}`, { [ana]: { bbq: 'BBQ' } });
	store.currentUid.set(`${ana}/lists/bbq`);
	send(`${me}/lists`, { other: { name: 'Other' } });
	assert.equal(get(store.currentUid), `${ana}/lists/bbq`);
	send(`joined/${me}`, null);
	assert.equal(get(store.currentUid), me);
});
