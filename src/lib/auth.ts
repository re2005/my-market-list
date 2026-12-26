import { firebaseAuth } from '$lib/firebase';
import {
	signInWithEmailAndPassword,
	signOut,
	createUserWithEmailAndPassword,
	sendPasswordResetEmail
} from 'firebase/auth';

// Sign-in function
export async function login(email: string, password: string) {
	try {
		return signInWithEmailAndPassword(firebaseAuth, email, password);
	} catch (error) {
		console.error('Login error:', error);
		throw error;
	}
}

export function signUp(email: string, password: string) {
	return createUserWithEmailAndPassword(firebaseAuth, email, password);
}
export async function forgotPassword(email: string) {
	return sendPasswordResetEmail(firebaseAuth, email);
}

// Sign-out function
export async function logout() {
	await signOut(firebaseAuth);
}

export function isValidEmail(email: string) {
	const emailRegex = /^[\w%+.-]+@([\w-]+\.)+[a-zA-Z]{2,7}$/;
	return emailRegex.test(email);
}

const MESSAGES: Record<string, string> = {
	'invalid-credential': 'That email and password don’t match. Check both and try again.',
	'user-not-found': 'There is no account with that email. Sign up instead.',
	'wrong-password': 'That email and password don’t match. Check both and try again.',
	'invalid-email': 'That email address isn’t complete. Check it and try again.',
	'email-already-in-use': 'That email already has an account. Log in instead.',
	'weak-password': 'Use a password with at least 6 characters.',
	'too-many-requests': 'Too many tries. Wait a few minutes, then try again.',
	'network-request-failed': 'You’re offline. Reconnect and try again.',
	'expired-action-code': 'This reset link has expired. Ask for a new one from the login page.',
	'invalid-action-code':
		'This reset link was already used or is broken. Ask for a new one from the login page.'
};

export function authMessage(error: unknown) {
	const code = String((error as { code?: string })?.code ?? '').replace('auth/', '');
	return MESSAGES[code] ?? `Something went wrong (${code || 'unknown error'}). Try again.`;
}
