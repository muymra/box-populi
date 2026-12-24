import { fail, redirect } from '@sveltejs/kit';
import { requireUser } from '#lib/server/authz.ts';
import { getDb } from '#lib/server/platform.ts';
import {
	cleanDisplayName,
	deletePerson,
	endSession,
	leaveGroup,
	myGroupsRead,
	regeneratePersonalLink,
	renamePerson,
	SESSION_COOKIE,
	signOutEverywhere
} from '#lib/server/identity.ts';
import { clearSessionCookie, SECRET_PAGE_HEADERS, setNewLinkCookie, takeNewLink } from '#lib/server/cookies.ts';
import { myLoansReads, returnCopy } from '#lib/server/lending.ts';
import { readAll } from '#lib/server/db.ts';
import { choosePin, pinSetAtRead, setPin } from '#lib/server/pins.ts';
import { positiveId } from '#lib/numbers.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const user = requireUser(event);
	event.setHeaders(SECRET_PAGE_HEADERS);
	const token = takeNewLink(event.cookies, event.url);
	const db = getDb();
	// One round trip (D59, D65).
	const r = await readAll(db, { groups: myGroupsRead(db, user.id), ...myLoansReads(db, user.id), pinSetAt: pinSetAtRead(db, user.id) });
	return {
		name: user.name,
		groups: r.groups,
		loans: { lent: r.lent, borrowed: r.borrowed },
		pinSetAt: r.pinSetAt,
		// Signed in just now with a code from the group's owner or a co-admin (D48): time to pick a new PIN.
		viaCode: event.url.searchParams.has('code'),
		// Just deleted a group from its Group tab: say so, since it has left every list.
		deletedGroup: event.url.searchParams.get('deleted')?.slice(0, 60) || null,
		newLink: token ? `${event.url.origin}/key/${token}` : null
	};
};

export const actions: Actions = {
	returned: async (event) => {
		const user = requireUser(event);
		const gameId = positiveId((await event.request.formData()).get('gameId'));
		if (gameId != null) await returnCopy(getDb(), user.id, gameId);
		return { returned: true };
	},

	rename: async (event) => {
		const user = requireUser(event);
		const raw = String((await event.request.formData()).get('displayName') ?? '');
		const name = cleanDisplayName(raw);
		if (!name) return fail(400, { renameError: 'Names are 1 to 40 characters.' });
		await renamePerson(getDb(), user.id, name);
		return { renamed: true };
	},

	// Setting or changing the PIN needs only this signed-in device, the way making a new sign-in link does (D47).
	// A change signs out the other devices (D90) and ends the sign-in link (D91).
	setPin: async (event) => {
		const user = requireUser(event);
		const chosen = choosePin((await event.request.formData()).get('pin'));
		if (!chosen.ok) return fail(400, { pinError: chosen.error });
		const { signedOut, linkEnded } = await setPin(getDb(), user.id, chosen.pin, Date.now(), event.cookies.get(SESSION_COOKIE) ?? null);
		return { pinSaved: true, signedOut, linkEnded };
	},

	newLink: async (event) => {
		const user = requireUser(event);
		// This device stays signed in; every other device is signed out.
		const link = await regeneratePersonalLink(getDb(), user.id, Date.now(), event.cookies.get(SESSION_COOKIE) ?? null);
		setNewLinkCookie(event.cookies, event.url, link);
		redirect(303, '/me#personal-link');
	},

	signOut: async (event) => {
		requireUser(event);
		const token = event.cookies.get(SESSION_COOKIE);
		if (token) await endSession(getDb(), token);
		clearSessionCookie(event.cookies, event.url);
		redirect(303, '/');
	},

	signOutEverywhere: async (event) => {
		const user = requireUser(event);
		const link = await signOutEverywhere(getDb(), user.id, Date.now());
		// This device signs straight back in through the new link, which the person must save.
		clearSessionCookie(event.cookies, event.url);
		setNewLinkCookie(event.cookies, event.url, link);
		redirect(303, '/signed-out');
	},

	leave: async (event) => {
		const user = requireUser(event);
		const groupId = String((await event.request.formData()).get('groupId') ?? '');
		const result = await leaveGroup(getDb(), user.id, groupId);
		if (!result.ok) {
			return fail(400, {
				leaveError: result.reason === 'owner_with_members' ? 'You own that group. Hand ownership to someone else first, or delete the group.' : 'You’re not in that group.'
			});
		}
		return { left: true };
	},

	deleteAccount: async (event) => {
		const user = requireUser(event);
		const confirm = String((await event.request.formData()).get('confirm') ?? '');
		if (confirm.trim().toLowerCase() !== 'delete') return fail(400, { deleteError: 'Type "delete" to confirm.' });
		const result = await deletePerson(getDb(), user.id);
		if (!result.ok) {
			return fail(400, { deleteError: `You own groups with other members: ${result.blockingGroups.join(', ')}. Hand them over or delete them first.` });
		}
		clearSessionCookie(event.cookies, event.url);
		redirect(303, '/');
	}
};
