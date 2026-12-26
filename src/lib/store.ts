import { derived, get as storeGet, writable } from 'svelte/store';
import { onValue, ref, child, push, set, remove } from 'firebase/database';
import { onAuthStateChanged } from 'firebase/auth';
import { firebaseDatabase, firebaseAuth } from '$lib/firebase';
import { FRUITS } from '$lib/fruits';

import type { User } from 'firebase/auth';

export const user = writable<User | null>(null);
export const loading = writable(true);
export const loadingList = writable(true);
export const list = writable<Record<string, string> | null>(null);
export const listSuggest = writable<Record<string, { value: string; amount: number }> | null>(null);
export const listFriends = writable<Record<string, string> | null>(null);
export const listInvites = writable<Record<string, string> | null>(null);
export const extraLists = writable<Record<string, { name: string }> | null>(null);
// The open list: its owner's uid, or <your uid>/lists/<id> for an extra one you made
export const currentUid = writable<string | null>(null);

const isExtra = (uid: string) => uid.includes('/');
// An extra list has no suggestions of its own, it uses those of your main list
const suggestPath = (uid: string) => `${uid.split('/')[0]}/list_suggest`;

// Your own lists first, then every connected one. Extra lists take their fruit from the end, so
// making one does not change the fruit of a friend.
export const lists = derived(
	[user, listFriends, extraLists],
	([$user, $listFriends, $extraLists]) =>
		$user
			? [
					{ uid: $user.uid, name: null, email: null, fruit: FRUITS[0] },
					...Object.entries($extraLists ?? {}).map(([id, { name }], i) => ({
						uid: `${$user.uid}/lists/${id}`,
						name: name ?? 'List',
						email: null,
						fruit: FRUITS[FRUITS.length - 1 - (i % (FRUITS.length - 1))]
					})),
					...Object.entries($listFriends ?? {}).map(([uid, email], i) => ({
						uid,
						name: null,
						email,
						fruit: FRUITS[1 + (i % (FRUITS.length - 1))]
					}))
				]
			: []
);
export const currentList = derived([lists, currentUid], ([$lists, $currentUid]) =>
	$lists.find(({ uid }) => uid === $currentUid)
);

function getData(uuid: string) {
	return ref(firebaseDatabase, uuid);
}

const getTotalSuggestAmount = (suggest: string) => {
	return (storeGet(listSuggest)?.[suggest]?.amount ?? 0) + 1;
};

// Functions to interact with Firebase
export const addItem = async (item: string) => {
	const uid = storeGet(currentUid);
	if (!uid) return;
	const docRef = getData(uid);
	try {
		const list = child(docRef, 'list');
		const newItem = push(list);
		await set(newItem, item);
		// Friends can see your suggestions, and an extra list is only for you
		if (isExtra(uid)) return;

		const matchSuggestion = child(docRef, 'list_suggest' + '/' + item);
		await set(matchSuggestion, {
			value: item,
			amount: getTotalSuggestAmount(item)
		});
	} catch (error) {
		console.error('Error adding item:', error);
	}
};

export const removeItem = async (item: string, fromList: 'list' | 'list_suggest') => {
	const uid = storeGet(currentUid);
	if (!uid) return;
	try {
		const listRef = getData(fromList === 'list' ? `${uid}/list` : suggestPath(uid));
		await remove(child(listRef, item));
	} catch (error) {
		console.error('Error removing item:', error);
	}
};

// Puts a removed item back exactly where it was
export const restoreItem = async (uid: string, key: string, value: string) => {
	try {
		await set(child(getData(uid), `list/${key}`), value);
	} catch (error) {
		console.error('Error restoring item:', error);
	}
};

// Opens the new list right away. Fails when it could not be saved.
export async function createList(name: string) {
	const uid = storeGet(user)?.uid;
	if (!uid) return;
	const newList = push(getData(`${uid}/lists`));
	const saved = set(newList, { name });
	currentUid.set(`${uid}/lists/${newList.key}`);
	try {
		await saved;
	} catch (error) {
		currentUid.set(uid);
		throw error;
	}
}

export const deleteList = async (uid: string) => {
	if (!isExtra(uid)) return;
	try {
		await remove(getData(uid));
	} catch (error) {
		console.error('Error deleting list:', error);
	}
};

function isValidFirebaseUid(uid: string) {
	const firebaseUidRegex = /^[a-zA-Z0-9]{28}$/;
	return firebaseUidRegex.test(uid);
}

export const removeFriend = async (uid: string) => {
	const ownerUid = storeGet(user)?.uid;
	if (!ownerUid) return;
	if (!isValidFirebaseUid(uid)) {
		console.warn('Invalid UUID');
		return;
	}
	try {
		const docRef = getData(`${ownerUid}/friends`);
		const listRef = child(docRef, uid);
		await remove(listRef);
	} catch (error) {
		console.warn('Error removing friend:', error);
	}
};

export const addFriend = async (uid: string, email: string) => {
	if (!isValidFirebaseUid(uid)) {
		console.warn('Invalid UUID');
		return;
	}
	const ownerUser = storeGet(user);
	if (!ownerUser) return;
	try {
		// Add to the owner's friends list
		const docRef = getData(`${ownerUser.uid}/friends`);
		const listRef = child(docRef, uid);
		await set(listRef, email);

		// Add to general invites
		const sharedLists = getData(`sharedLists/${uid}`);
		const sharedListsRef = child(sharedLists, ownerUser.uid);
		await set(sharedListsRef, ownerUser.email);
	} catch (error) {
		console.warn('Error adding friend:', error);
	}
};

export function confirmFriend(friend: { [key: string]: string }) {
	const ownerUser = storeGet(user);
	if (!ownerUser || !friend) return;

	// Add to the owner's friends list
	const docRef = getData(`${ownerUser.uid}/friends`);
	const listRef = child(docRef, Object.keys(friend)[0]);
	set(listRef, Object.values(friend)[0]);

	// Remove from general invites
	const sharedLists = getData(`sharedLists/${ownerUser.uid}`);
	const sharedListsRef = child(sharedLists, Object.keys(friend)[0]);
	remove(sharedListsRef);
}

// Only your own invites: the rest of sharedLists holds other people's emails
function listenToSharedLists(uid: string) {
	const sharedLists = getData(`sharedLists/${uid}`);
	const unsubscribe = onValue(sharedLists, (snapshot) => {
		listInvites.set(snapshot.val());
	});
	return unsubscribe;
}

function listenToFriendsList(uid: string) {
	const friendsRef = getData(`${uid}/friends`);
	const unsubscribe = onValue(friendsRef, (snapshot) => {
		listFriends.set(snapshot.val());
		// The open list is gone when that person is no longer connected
		if (!isExtra(storeGet(currentUid)!) && !storeGet(currentList)) currentUid.set(uid);
	});
	return unsubscribe;
}

function listenToExtraLists(uid: string) {
	return onValue(getData(`${uid}/lists`), (snapshot) => {
		extraLists.set(snapshot.val());
		// The open list can be deleted on another phone
		if (isExtra(storeGet(currentUid)!) && !storeGet(currentList)) currentUid.set(uid);
	});
}

// The list each person had open last. A browser can refuse to keep it.
function lastList(userUid: string, open?: string) {
	const key = `last-list/${userUid}`;
	try {
		if (open) localStorage.setItem(key, open);
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}

// Listen to authentication changes
let stopListening: (() => void)[] = [];

onAuthStateChanged(firebaseAuth, (firebaseUser) => {
	loading.set(true);
	// Nothing of the previous user may stay behind
	stopListening.forEach((stop) => stop());
	listFriends.set(null);
	listInvites.set(null);
	extraLists.set(null);

	user.set(firebaseUser);
	currentUid.set(firebaseUser && (lastList(firebaseUser.uid) ?? firebaseUser.uid));
	stopListening = firebaseUser
		? [listenToFriendsList, listenToExtraLists, listenToSharedLists].map((listen) =>
				listen(firebaseUser.uid)
			)
		: [];
	loading.set(false);
});

// Subscribe to the open list. Not to the whole record: that also holds its owner's friends
const listParts = { list, list_suggest: listSuggest };
let stopList: (() => void)[] = [];

currentUid.subscribe((uid) => {
	stopList.forEach((stop) => stop());
	stopList = [];

	if (!uid) {
		list.set(null);
		listSuggest.set(null);
		return;
	}

	lastList(storeGet(user)!.uid, uid);
	loadingList.set(true);
	const waiting = new Set(Object.keys(listParts));
	stopList = Object.entries(listParts).map(([part, store]) =>
		onValue(getData(part === 'list' ? `${uid}/list` : suggestPath(uid)), (snapshot) => {
			// Always overwrite: a list without data must not keep showing the previous one
			store.set(snapshot.val());
			waiting.delete(part);
			loadingList.set(waiting.size > 0);
		})
	);
});
