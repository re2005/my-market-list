import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const { rules } = JSON.parse(readFileSync(new URL('../database.rules.json', import.meta.url)));
const DATA = {
	ana: {
		friends: { bob: 'bob@example.com' },
		list: { a: 'Milk' },
		lists: { bbq: { name: 'BBQ' } }
	},
	bob: { friends: { ana: 'ana@example.com' } },
	// Eve added Ana on her own side, but Ana never accepted
	eve: { friends: { ana: 'ana@example.com' } }
};

// Works through a path like Firebase does: access given higher up also counts further down
function may(uid, kind, path) {
	const root = {
		child: (at) => ({
			exists: () => at.split('/').reduce((node, key) => node?.[key], DATA) != null
		})
	};
	const names = ['auth', 'root'];
	const values = [uid && { uid }, root];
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
		const rule = node[`.${kind}`];
		if (rule && new Function(...names, `return ${rule}`)(...values)) return true;
	}
	return false;
}
const allowed = (path) =>
	[null, 'ana', 'bob', 'eve'].flatMap((uid) =>
		['read', 'write'].filter((kind) => may(uid, kind, path)).map((kind) => `${uid} ${kind}`)
	);

test('a list is open to its owner and the friends the owner accepted, nobody else', () => {
	const both = ['ana read', 'ana write', 'bob read', 'bob write'];
	assert.deepEqual(allowed('ana/list'), both);
	assert.deepEqual(allowed('ana/list/a'), both);
	assert.deepEqual(allowed('ana/list_suggest/Milk'), both);
});

test('an extra list is only for the person who made it', () => {
	assert.deepEqual(allowed('ana/lists'), ['ana read', 'ana write']);
	assert.deepEqual(allowed('ana/lists/bbq/list/a'), ['ana read', 'ana write']);
});

test('nobody else can see or change who your friends are', () => {
	assert.deepEqual(allowed('ana/friends'), ['ana read', 'ana write']);
	assert.deepEqual(allowed('ana/friends/eve'), ['ana read', 'ana write']);
	assert.deepEqual(allowed('ana'), []);
});

test('an invite is seen by the person invited, and sent only in your own name', () => {
	assert.deepEqual(allowed('sharedLists'), []);
	assert.deepEqual(allowed('sharedLists/ana'), ['ana read']);
	assert.deepEqual(allowed('sharedLists/ana/eve'), ['ana read', 'ana write', 'eve write']);
});

test('the icon library can be looked up, but not browsed or changed', () => {
	const everyone = ['ana read', 'bob read', 'eve read'];
	assert.deepEqual(allowed('library/names/en/milk'), everyone);
	assert.deepEqual(allowed('library/icons/milk'), everyone);
	for (const path of ['library', 'library/names', 'library/names/en', 'library/icons'])
		assert.deepEqual(allowed(path), []);
});
