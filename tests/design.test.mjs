import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FRUITS } from '../src/lib/fruits.ts';
import { PALETTES, peelReach, stickerFor } from '../src/lib/sticker.ts';

const luminance = (hex) => {
	const [r, g, b] = [1, 3, 5].map((i) => {
		const c = parseInt(hex.slice(i, i + 2), 16) / 255;
		return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
	const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (light + 0.05) / (dark + 0.05);
};

test('an item always gets the same sticker, whatever the casing', () => {
	assert.deepEqual(stickerFor('Milk'), stickerFor(' milk '));
	assert.notDeepEqual(stickerFor('Milk'), stickerFor('Eggs'));
});

test('any text gets a printable sticker', () => {
	for (const name of ['', 'A', '🍌', 'Pão de queijo', 'x'.repeat(500)]) {
		const sticker = stickerFor(name);
		for (const part of ['bg', 'ink', 'accent', 'shape', 'face', 'print', 'size'])
			assert.ok(sticker[part], `${name.slice(0, 20)}: ${part}`);
		assert.ok(peelReach(sticker.shape, 120, 50) > 0);
	}
	assert.ok(['block', 'scallop'].includes(stickerFor('x'.repeat(500)).shape));
});

test('text is readable on every sticker and every sky', () => {
	for (const { bg, ink } of PALETTES) assert.ok(contrast(bg, ink) >= 4.5, `${ink} on ${bg}`);
	for (const { name, sky, ink } of FRUITS) assert.ok(contrast(sky, ink) >= 4.5, name);
});
