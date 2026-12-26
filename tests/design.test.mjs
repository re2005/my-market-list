import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FRUITS } from '../src/lib/fruits.ts';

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

test('text is readable on every sky', () => {
	for (const { name, sky, ink } of FRUITS) assert.ok(contrast(sky, ink) >= 4.5, name);
});
