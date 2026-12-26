import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { beforeEach, test } from 'node:test';

const env = (globalThis.fakeEnv = {});
registerHooks({
	resolve: (specifier, context, next) => {
		if (specifier === '$env/dynamic/private')
			return { url: 'data:text/javascript,export const env = fakeEnv', shortCircuit: true };
		const local = specifier.replace(/^\$lib\/(.*)/, '../src/lib/$1.ts');
		return next(local === specifier ? specifier : new URL(local, import.meta.url).href, context);
	}
});
const { drawingKey, svgFrom } = await import('../src/lib/drawing.ts');
const { POST } = await import('../src/routes/api/drawing/+server.ts');

const SVG = '<svg xmlns="http://www.w3.org/2000/svg"><circle r="9"/></svg>';
let asked; // What Claude was sent
let answer; // What Claude sends back
globalThis.fetch = async (input, init) => {
	const request = new Request(input, init);
	asked.push(await request.json());
	return answer();
};
const message = (text, stop_reason = 'end_turn') =>
	Response.json({ type: 'message', content: [{ type: 'text', text }], stop_reason });
const googleLogin = async (_url, { body }) =>
	new Response(null, { status: JSON.parse(body).idToken === 'good' ? 200 : 400 });

const draw = async (name, token = 'good') => {
	const request = new Request('http://localhost/api/drawing', {
		method: 'POST',
		headers: token ? { authorization: `Bearer ${token}` } : {},
		body: JSON.stringify({ name })
	});
	try {
		const response = await POST({ request, fetch: googleLogin });
		return { status: response.status, svg: await response.text() };
	} catch (error) {
		return { status: error.status };
	}
};

beforeEach(() => {
	env.ANTHROPIC_API_KEY = 'test';
	asked = [];
	answer = () => message(SVG);
});

test('draws a product with the cheapest model', async () => {
	assert.deepEqual(await draw(' Milk '), { status: 200, svg: SVG });
	assert.equal(asked[0].model, 'claude-haiku-5-5');
	assert.equal(asked[0].messages[0].content, 'Milk');
});

test('never spends credit without a login, a key or a usable name', async () => {
	assert.equal((await draw('Milk', null)).status, 401);
	assert.equal((await draw('Milk', 'forged')).status, 401);
	for (const name of [undefined, 7, '', '  ', 'a'.repeat(81)])
		assert.equal((await draw(name)).status, 400);
	delete env.ANTHROPIC_API_KEY;
	assert.equal((await draw('Milk')).status, 503);
	assert.deepEqual(asked, []);
});

test('tells a failed drawing from Claude being unavailable', async (t) => {
	t.mock.method(console, 'error', () => {});
	answer = () => message('Sorry, I cannot draw that.');
	assert.equal((await draw('Milk')).status, 502);
	answer = () => message(SVG, 'max_tokens');
	assert.equal((await draw('Milk')).status, 502);
	answer = () => Response.json({ type: 'error' }, { status: 401 });
	assert.equal((await draw('Milk')).status, 503);
});

test('takes the drawing out of the reply and makes it a valid image', () => {
	assert.equal(svgFrom(`Here:\n\`\`\`svg\n${SVG}\n\`\`\``), SVG);
	assert.equal(svgFrom('<svg><circle r="9"/></svg>'), SVG);
	assert.equal(svgFrom('no drawing'), null);
	assert.equal(svgFrom(`<svg>${'x'.repeat(20_000)}</svg>`), null);
});

test('gives every name one key the database accepts', () => {
	assert.equal(drawingKey(' Milk'), drawingKey('milk'));
	for (const name of ['1.5L milk', 'salt/pepper', '#1 [new] $5', 'Pão', '牛奶'.repeat(40)]) {
		assert.doesNotMatch(drawingKey(name), /[.$#[\]/]/);
		assert.ok(Buffer.byteLength(drawingKey(name)) <= 768);
	}
});
