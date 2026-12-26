import { sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { env } from '$env/dynamic/private';

// The server's own way into the database. The database rules do not apply to it, so it is the
// only one that can change the shared library.
let token = { value: '', expires: 0 };

async function accessToken() {
	if (token.expires > Date.now()) return token.value;

	let account: { client_email: string; private_key: string };
	try {
		// The key itself on Vercel, the name of the key file on your own computer
		const key = env.FIREBASE_SERVICE_ACCOUNT!;
		account = JSON.parse(key.startsWith('{') ? key : readFileSync(key, 'utf8'));
	} catch {
		// The original error quotes a piece of the key, which must not end up in the logs
		throw new Error('FIREBASE_SERVICE_ACCOUNT is not a key or a key file');
	}

	const now = Math.floor(Date.now() / 1000);
	const unsigned = [
		{ alg: 'RS256', typ: 'JWT' },
		{
			iss: account.client_email,
			scope: 'https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/firebase.database',
			aud: 'https://oauth2.googleapis.com/token',
			iat: now,
			exp: now + 3600
		}
	]
		.map((part) => Buffer.from(JSON.stringify(part)).toString('base64url'))
		.join('.');
	const signature = sign('RSA-SHA256', Buffer.from(unsigned), account.private_key);

	const response = await fetch('https://oauth2.googleapis.com/token', {
		method: 'POST',
		body: new URLSearchParams({
			grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
			assertion: `${unsigned}.${signature.toString('base64url')}`
		})
	});
	if (!response.ok) throw new Error(`Google refused the service account (${response.status})`);
	const { access_token, expires_in } = await response.json();
	token = { value: access_token, expires: Date.now() + (expires_in - 60) * 1000 };
	return token.value;
}

async function call(path: string, init: RequestInit = {}): Promise<string | null> {
	const url = `${path.split('/').map(encodeURIComponent).join('/')}.json`;
	const response = await fetch(new URL(url, env.VITE_FIREBASE_DATABASE_URL), {
		...init,
		headers: { authorization: `Bearer ${await accessToken()}` }
	});
	if (!response.ok) throw new Error(`The database answered ${response.status}`);
	return response.json();
}

export const read = (path: string) => call(path);
export const write = (path: string, value: string) =>
	call(path, { method: 'PUT', body: JSON.stringify(value) });
