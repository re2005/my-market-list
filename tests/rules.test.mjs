import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const { rules } = JSON.parse(readFileSync(new URL('../database.rules.json', import.meta.url)));
const DATA = {
	ana: {
		friends: { bob: 'bob@example.com' },
		list: { a: 'Milk' },
		lists: {
			bbq: {
				name: 'BBQ',
				list: { a: 'Ribs' },
				friends: { cat: 'cat@example.com' },
				invites: { eve: 'eve@example.com' }
			}
		}
	},
	bob: { friends: { ana: 'ana@example.com' } },
	// Eve added Ana on her own side, but Ana never accepted
	eve: { friends: { ana: 'ana@example.com' } },
	cat: {},
	joined: { cat: { ana: { bbq: 'BBQ' } } }
};

const snapshot = (value, removing = false) => ({
	exists: () => !removing && value != null,
	val: () => (removing ? null : (value ?? null))
});

// Works through a path like Firebase does: access given higher up also counts further down
function may(uid, kind, path, removing = false) {
	const at = (node, keys) => keys.reduce((next, key) => next?.[key], node);
	const root = {
		child: (where) => snapshot(at(DATA, where.split('/')))
	};
	const names = ['auth', 'root', 'data', 'newData'];
	const current = at(DATA, path.split('/'));
	const values = [
		uid && { uid },
		root,
		snapshot(current),
		snapshot(kind === 'write' && !removing ? (current ?? true) : null, removing)
	];
	let node = rules;
	for (const key of ['', ...path.split('/')]) {
		if (key) {
			const wildcard = Object.keys(node).find((name) => name.startsWith('$'));
			if (!(key in node) && wildcard) {
				names.push(wildcard);
				values.push(key);
			}
			node = node[key] ?? node[wildcard];
			if (!node) return false;
		}
		const rule = node[`.${kind === 'remove' ? 'write' : kind}`];
		if (rule && new Function(...names, `return ${rule}`)(...values)) return true;
	}
	return false;
}
const allowed = (path, kinds = ['read', 'write']) =>
	[null, 'ana', 'bob', 'eve', 'cat'].flatMap((uid) =>
		kinds.filter((kind) => may(uid, kind, path, kind === 'remove')).map((kind) => `${uid} ${kind}`)
	);

test('a list is open to its owner and the friends the owner accepted, nobody else', () => {
	const both = ['ana read', 'ana write', 'bob read', 'bob write'];
	assert.deepEqual(allowed('ana/list'), both);
	assert.deepEqual(allowed('ana/list/a'), both);
	assert.deepEqual(allowed('ana/list_suggest/Milk'), both);
});

test('an extra list stays closed to main-list friends, and opens to its own guests', () => {
	assert.deepEqual(allowed('ana/lists'), ['ana read', 'ana write']);
	assert.deepEqual(allowed('ana/lists/bbq/list/a'), [
		'ana read',
		'ana write',
		'cat read',
		'cat write'
	]);
	assert.deepEqual(allowed('ana/lists/bbq/name'), ['ana read', 'ana write', 'cat read']);
	assert.deepEqual(allowed('ana/list'), ['ana read', 'ana write', 'bob read', 'bob write']);
});

test('nobody else can see who your friends are, and a guest can only leave', () => {
	assert.deepEqual(allowed('ana/friends'), ['ana read', 'ana write']);
	assert.deepEqual(allowed('ana/friends/bob'), ['ana read', 'ana write']);
	assert.deepEqual(allowed('ana/friends/bob', ['remove']), ['ana remove', 'bob remove']);
	assert.deepEqual(allowed('ana/friends/eve', ['write']), ['ana write']);
	assert.deepEqual(allowed('ana'), []);
});

test('an extra-list invite can be sent by the guest, and a joined list is only seen by them', () => {
	assert.deepEqual(allowed('ana/lists/bbq/invites/eve'), ['ana read', 'ana write', 'eve write']);
	assert.deepEqual(allowed('joined/cat'), ['cat read']);
	assert.deepEqual(allowed('joined/cat/ana/bbq'), ['ana write', 'cat read']);
	assert.deepEqual(allowed('joined/cat/ana/bbq', ['remove']), ['ana remove', 'cat remove']);
});

test('an invite is seen by the person invited, and sent only in your own name', () => {
	assert.deepEqual(allowed('sharedLists'), []);
	assert.deepEqual(allowed('sharedLists/ana'), ['ana read']);
	assert.deepEqual(allowed('sharedLists/ana/eve'), ['ana read', 'ana write', 'eve write']);
});

test('the icon library can be looked up, but not browsed or changed', () => {
	const everyone = ['ana read', 'bob read', 'eve read', 'cat read'];
	assert.deepEqual(allowed('library/names/en/milk'), everyone);
	assert.deepEqual(allowed('library/icons/milk'), everyone);
	for (const path of ['library', 'library/names', 'library/names/en', 'library/icons'])
		assert.deepEqual(allowed(path), []);
});
