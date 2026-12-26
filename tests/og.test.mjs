import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const pngSize = (path) => {
	const data = readFileSync(path);
	assert.equal(data.toString('ascii', 1, 4), 'PNG');
	return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) };
};

test('link previews use a 1200 by 630 image and the matching tags', () => {
	assert.deepEqual(pngSize(new URL('../static/og.png', import.meta.url)), {
		width: 1200,
		height: 630
	});
	const layout = readFileSync(new URL('../src/routes/+layout.svelte', import.meta.url), 'utf8');
	for (const tag of [
		'property="og:image"',
		'property="og:title"',
		'name="twitter:card"',
		'name="twitter:image"'
	])
		assert.ok(layout.includes(tag), tag);
	assert.ok(layout.includes('/og.png'));
});
