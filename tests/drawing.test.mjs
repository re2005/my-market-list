import assert from 'node:assert/strict';
import { generateKeyPairSync, verify } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const ACCOUNT = JSON.stringify({
	client_email: 'server@example.com',
	private_key: privateKey.export({ type: 'pkcs8', format: 'pem' })
});
const PRODUCTS = { Milk: 'milk', Leite: 'Milk\n', melk: 'milk', Pão: 'bread' };

let library; // What the database holds
let asked; // What Claude was asked: names and drawings
let named; // What Claude answers for a name
let drawn; // What Claude answers for a drawing
const message = (text, stop_reason = 'end_turn') =>
	Response.json({ type: 'message', content: [{ type: 'text', text }], stop_reason });

globalThis.fetch = async (input, init) => {
	const request = new Request(input, init);
	const { host, pathname } = new URL(request.url);
	if (host === 'oauth2.googleapis.com') {
		const [head, claims, signature] = (await request.formData()).get('assertion').split('.');
		const signed = Buffer.from(`${head}.${claims}`);
		assert.ok(verify('RSA-SHA256', signed, publicKey, Buffer.from(signature, 'base64url')));
		assert.equal(JSON.parse(Buffer.from(claims, 'base64url')).iss, 'server@example.com');
		return Response.json({ access_token: 'server', expires_in: 3600 });
	}
	if (host === 'example.firebaseio.com') {
		if (request.headers.get('authorization') !== 'Bearer server' || library === null)
			return new Response(null, { status: 401 });
		const path = pathname.split('/').map(decodeURIComponent).join('/').slice(1, -5);
		if (request.method === 'PUT') library[path] = await request.json();
		return Response.json(library[path] ?? null);
	}
	const { model, system, messages } = await request.json();
	const drawing = system.startsWith('You draw');
	asked.push(`${drawing ? 'draw' : 'name'} ${messages[0].content} with ${model}`);
	return drawing ? drawn() : named(messages[0].content);
};
const googleLogin = async (_url, { body }) =>
	new Response(null, { status: JSON.parse(body).idToken === 'good' ? 200 : 400 });

const draw = async (name, { token = 'good', language = 'en' } = {}) => {
	const request = new Request('http://localhost/api/drawing', {
		method: 'POST',
		headers: token ? { authorization: `Bearer ${token}` } : {},
		body: JSON.stringify({ name, language })
	});
	try {
		const response = await POST({ request, fetch: googleLogin });
		return { status: response.status, svg: await response.text() };
	} catch (error) {
		return { status: error.status };
	}
};

beforeEach(() => {
	env.CLAUDE_KEY = 'test';
	env.FIREBASE_SERVICE_ACCOUNT = ACCOUNT;
	env.VITE_FIREBASE_DATABASE_URL = 'https://example.firebaseio.com';
	library = {};
	asked = [];
	named = (name) => message(`<product>${PRODUCTS[name] ?? name.toLowerCase()}</product>`);
	drawn = () => message(SVG);
});

test('draws a product once for every language, with the cheapest model', async () => {
	assert.deepEqual(await draw(' Milk '), { status: 200, svg: SVG });
	assert.deepEqual(await draw('Leite', { language: 'pt' }), { status: 200, svg: SVG });
	assert.deepEqual(await draw('melk', { language: 'nl' }), { status: 200, svg: SVG });
	assert.deepEqual(await draw('MELK', { language: 'nl' }), { status: 200, svg: SVG });
	assert.deepEqual(asked, [
		'name Milk with claude-haiku-5-5',
		'draw milk with claude-haiku-5-5',
		'name Leite with claude-haiku-5-5',
		'name melk with claude-haiku-5-5'
	]);
	assert.deepEqual(library, {
		'library/names/en/milk': 'milk',
		'library/names/pt/leite': 'milk',
		'library/names/nl/melk': 'milk',
		'library/icons/milk': SVG
	});
});

test('the server key can also be the name of its file', async (t) => {
	const folder = mkdtempSync(join(tmpdir(), 'key-'));
	t.after(() => rmSync(folder, { recursive: true }));
	env.FIREBASE_SERVICE_ACCOUNT = join(folder, 'key.json');
	const { read } = await import('../src/lib/server/library.ts?not-logged-in-yet');
	await assert.rejects(read('library/icons/milk'), /not a key or a key file/);
	writeFileSync(env.FIREBASE_SERVICE_ACCOUNT, ACCOUNT);
	library['library/icons/milk'] = SVG;
	assert.equal(await read('library/icons/milk'), SVG);
});

test('stores names under the key the app looks for', async () => {
	await draw('Pão', { language: 'pt' });
	assert.equal(library[`library/names/pt/${drawingKey('Pão')}`], 'bread');
});

test('takes the final answer when Claude thinks out loud', async () => {
	named = () =>
		message('<product>flank steak</product>\n\nWait, more precise: <product>Bavette</product>');
	assert.equal((await draw('Bavette')).status, 200);
	assert.equal(library['library/names/en/bavette'], 'bavette');
});

test('a removed icon is drawn again', async () => {
	library['library/names/en/milk'] = 'milk';
	assert.equal((await draw('Milk')).status, 200);
	assert.deepEqual(asked, ['draw milk with claude-haiku-5-5']);
});

test('never spends credit without a login, the keys or a usable request', async (t) => {
	t.mock.method(console, 'error', () => {});
	assert.equal((await draw('Milk', { token: null })).status, 401);
	assert.equal((await draw('Milk', { token: 'forged' })).status, 401);
	for (const name of [undefined, 7, '', '  ', 'a'.repeat(81)])
		assert.equal((await draw(name)).status, 400);
	for (const language of [null, '', 'EN', '../icons'])
		assert.equal((await draw('Milk', { language })).status, 400);
	library = null;
	assert.equal((await draw('Milk')).status, 503);
	for (const key of ['CLAUDE_KEY', 'FIREBASE_SERVICE_ACCOUNT']) {
		delete env[key];
		assert.equal((await draw('Milk')).status, 503);
	}
	assert.deepEqual(asked, []);
});

test('saves nothing that is not a product or a drawing', async (t) => {
	t.mock.method(console, 'error', () => {});
	named = () => message('Sorry, I cannot tell what this is.');
	assert.equal((await draw('Milk')).status, 502);
	named = () => message('milk', 'refusal');
	assert.equal((await draw('Milk')).status, 502);
	named = () => Response.json({ type: 'error' }, { status: 401 });
	assert.equal((await draw('Milk')).status, 503);
	assert.deepEqual(library, {});

	named = () => message('milk');
	drawn = () => message('Sorry, I cannot draw that.');
	assert.equal((await draw('Milk')).status, 502);
	drawn = () => message(SVG, 'max_tokens');
	assert.equal((await draw('Milk')).status, 502);
	assert.deepEqual(library, { 'library/names/en/milk': 'milk' });
});

test('turns down a drawing a browser could not show', () => {
	const svg = (inside) => svgFrom(`<svg viewBox="0 0 9 9">${inside}</svg>`);
	assert.ok(svg('<!-- a > b --><g fill="red"><path d="M0 0"/></g><title>Fish &amp; chips</title>'));
	assert.ok(svg('<path fill="#fff" stroke="#A1B2C3" d="M0 0"/><use href="#leaf"/>'));
	for (const broken of [
		'<path d="M0 0',
		'<g><path d="M0 0"/>',
		'<g></svg></g>',
		'<path d=M0/>',
		'<path fill="red" d="M0 0" fill="blue"/>',
		'<title>Fish & chips</title>',
		'<title>1 < 2</title>',
		'<path fill="#B9smell" d="M0 0"/>'
	])
		assert.equal(svg(broken), null, broken);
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
