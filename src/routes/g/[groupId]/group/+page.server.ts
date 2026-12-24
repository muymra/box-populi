import { fail, redirect } from '@sveltejs/kit';
import { readGroup, requireRole } from '#lib/server/authz.ts';
import { membersRead } from '#lib/server/catalog.ts';
import {
	archiveGroup,
	claimOwnership,
	deleteGroup,
	ownerAwayRead,
	restoreGroup,
	setFillerRule,
	setStaleDays,
	gameCountsRead,
	memberActions,
	regenerateCode,
	removeMember,
	renameGroup,
	letIn,
	reinstateMember,
	setProbation,
	suspendMember,
	setGroupChat,
	setCoAdmin,
	setGroupTheme,
	transferOwnership,
	type AdminResult
} from '#lib/server/group-admin.ts';
import type { Actor } from '#lib/server/permissions.ts';
import { known, one, readAll, rowsOf, type DB } from '#lib/server/db.ts';
import { setNightPlanners } from '#lib/server/nights.ts';
import { formatSignInCode, makeSignInCode, memberReachRead, mergeMember, recoveryTools } from '#lib/server/recovery.ts';
import { assembleGuestHistory, guestHistoryReads, linkGuestPlays } from '#lib/server/guest-plays.ts';
import { can } from '#lib/server/permissions.ts';
import { getDb } from '#lib/server/platform.ts';
import { markAround, setAway } from '#lib/server/away.ts';
import { isAway } from '#lib/away.ts';
import type { Actions, PageServerLoad, RequestEvent } from './$types';

export const load: PageServerLoad = async (event) => {
	const db = getDb();
	const { groupId } = event.params;
	const { access, extras } = await readGroup(event, db, groupId);
	const me = event.locals.user;
	// Controls only for members of a writable group; the server checks every action again anyway.
	const actor: Actor | null = me && access.role && !access.readonly ? { id: me.id, role: access.role } : null;
	const manages = actor != null && actor.role !== 'member';
	// One round trip after the access check (D59, D65).
	const r = await readAll(db, {
		members: membersRead(db, groupId),
		counts: gameCountsRead(db, groupId),
		reach: memberReachRead(db, groupId),
		// Since when someone's been waiting or suspended (D79), for the waiting list and the tags.
		since: rowsOf<{ user_id: string; waiting_since: number | null; suspended_at: number | null }>(
			db,
			'SELECT user_id, waiting_since, suspended_at FROM memberships WHERE group_id = ?1 AND (waiting_since IS NOT NULL OR suspended_at IS NOT NULL)',
			groupId
		),
		away: access.role === 'admin' ? ownerAwayRead(db, groupId, Date.now(), event.locals.config.ownerAwayDays) : known(false),
		// Members who've been away (D86): how many of their games are off the shelf while they are. The one
		// read here that joins copies to memberships, since group_copies leaves these copies out.
		offShelf: extras.away.hides
			? rowsOf<{ user_id: string; n: number }>(
					db,
					`SELECT m.user_id, COUNT(*) AS n FROM memberships m JOIN copies c ON c.user_id = m.user_id
					 WHERE m.group_id = ?1 AND m.off_shelf = 1
					   AND NOT EXISTS (SELECT 1 FROM hidden_copies h WHERE h.group_id = m.group_id AND h.user_id = c.user_id AND h.game_id = c.game_id)
					 GROUP BY m.user_id`,
					groupId
				)
			: known([]),
		// Guest plays to a member (D37): the guest names and what they were in, for the owner and co-admins.
		...(manages ? guestHistoryReads(db, groupId) : { guestPlays: known([]), guestNights: known([]) })
	});
	const { members, counts, reach, away } = r;
	const now = Date.now();
	const offShelf = new Map(r.offShelf.map((o) => [o.user_id, o.n]));
	const since = new Map(r.since.map((s) => [s.user_id, s.waiting_since ?? s.suspended_at ?? 0]));
	const guests = manages ? assembleGuestHistory(r.guestPlays, r.guestNights) : [];
	return {
		guests,
		now,
		// Members who've been away (D86): the group's months (null while off) and whether their games leave the shelf.
		awaySetting: extras.away,
		nightsBy: extras.nightsBy === 'admins' ? ('admins' as const) : ('members' as const),
		// New members wait to be let in (D79). Everyone sees who's waiting; the owner and co-admins act.
		probationOn: extras.probation,
		canManage: actor != null && actor.role !== 'member',
		// Deleting stays open to the owner of a suspended group.
		// Archiving (D50): the owner archives and restores, and a co-admin once the owner has been away
		// OWNER_AWAY_DAYS (60 unless the instance sets it); the owner deletes, once archived. A co-admin who may not is told why.
		canArchive: actor != null && (actor.role === 'owner' || (actor.role === 'admin' && away)) && !access.group.isDemo,
		archiveWaits: actor != null && actor.role === 'admin' && !away && !access.group.isDemo,
		// Taking over as owner (D51): a co-admin, once the owner has been away OWNER_AWAY_DAYS.
		canClaim: actor != null && actor.role === 'admin' && away && !access.group.isDemo,
		restoreWaits: me != null && access.role === 'admin' && access.group.archived && !access.group.suspended && !away,
		/** For saying the days-away rule out loud wherever it applies. */
		ownerAwayDays: event.locals.config.ownerAwayDays,
		ownerIsAway: away,
		canRestore:
			me != null &&
			(access.role === 'owner' || (access.role === 'admin' && away)) &&
			access.group.archived &&
			!access.group.suspended &&
			!access.group.isDemo,
		canDelete: me != null && access.role === 'owner' && (access.group.archived || access.group.suspended) && !access.group.isDemo,
		members: members.map((m) => ({
			id: m.id,
			name: m.name,
			role: m.role,
			standing: m.standing,
			/** When they started waiting, or were suspended (D79). */
			since: since.get(m.id) ?? null,
			colorIndex: m.colorIndex,
			lastSeenAt: m.lastSeenAt,
			/** When they were last around (D86), and whether that makes them away here. */
			activeAt: m.activeAt,
			away: isAway(m.activeAt, extras.away.months, now),
			/** Their games on the shelf, and those off it while they're away (D86). */
			games: counts.get(m.id) ?? 0,
			gamesOff: offShelf.get(m.id) ?? 0,
			isMe: m.id === me?.id,
			actions: actor
				? [
						...memberActions(actor, m),
						...(isAway(m.activeAt, extras.away.months, now) && can(actor.role, 'mark_around', { targetIsSelf: m.id === actor.id }) ? (['mark_around'] as const) : [])
					]
				: [],
			// For the owner and co-admins only: who still needs a PIN, and who can be helped back in (D48).
			noPin: actor != null && actor.role !== 'member' && reach.get(m.id)?.hasPin === false,
			tools: actor ? recoveryTools(actor, m, reach.get(m.id)?.groups ?? 0) : [],
			canLinkGuests:
				actor != null && guests.length > 0 && can(actor.role, 'link_guest_plays', { targetRole: m.role, targetStanding: m.standing, targetIsSelf: m.id === actor.id }),
			// Why the helping-back-in tools aren't offered, said in the panel rather than left out silently.
			helpNote:
				actor && actor.role !== 'member' && m.id !== me?.id
					? (reach.get(m.id)?.groups ?? 0) > 1
						? ('other_group' as const)
						: recoveryTools(actor, m, 1).length === 0
							? ('role' as const)
							: null
					: null,
			joinedAt: reach.get(m.id)?.joinedAt ?? 0,
			// Only an entry in this group alone can take another's things in a merge (D65). For those who can
			// merge: whether someone is in another group too is nobody else's business.
			onlyHere: actor != null && actor.role !== 'member' && (reach.get(m.id)?.groups ?? 0) === 1
		}))
	};
};

/** requireRole, then the action with the caller as actor. The group functions check the role table. */
async function act(
	event: RequestEvent,
	min: 'admin' | 'owner',
	run: (db: DB, groupId: string, actor: Actor, form: FormData) => Promise<AdminResult>,
	opts: { allowSuspended?: boolean; allowArchived?: boolean } = {}
): Promise<AdminResult> {
	const db = getDb();
	const { groupId } = event.params;
	const { actor } = await requireRole(event, db, groupId, min, opts);
	return run(db, groupId, actor, await event.request.formData());
}

const target = (form: FormData) => String(form.get('userId') ?? '');

export const actions: Actions = {
	rename: async (event) => {
		const result = await act(event, 'admin', (db, id, actor, form) => renameGroup(db, id, actor, form.get('name')));
		return result.ok ? { renamed: true } : fail(400, { renameError: result.error });
	},

	chat: async (event) => {
		const result = await act(event, 'admin', (db, id, actor, form) => setGroupChat(db, id, actor, form.get('chatUrl')));
		return result.ok ? { chatSaved: true } : fail(400, { chatError: result.error });
	},

	nightsBy: async (event) => {
		const result = await act(event, 'admin', (db, id, actor, form) => setNightPlanners(db, id, actor, form.get('nightsBy')));
		return result.ok ? { nightsBySaved: true } : fail(400, { nightsByError: result.error });
	},

	stale: async (event) => {
		const result = await act(event, 'admin', (db, id, actor, form) => setStaleDays(db, id, actor, form.get('staleDays')));
		return result.ok ? { staleSaved: true } : fail(400, { staleError: result.error });
	},

	filler: async (event) => {
		const result = await act(event, 'admin', (db, id, actor, form) => setFillerRule(db, id, actor, form.get('fillerMinutes'), form.get('fillerWeight')));
		return result.ok ? { fillerSaved: true } : fail(400, { fillerError: result.error });
	},

	theme: async (event) => {
		const result = await act(event, 'admin', (db, id, actor, form) => setGroupTheme(db, id, actor, form.get('theme')));
		return result.ok ? { themeSaved: true } : fail(400, { themeError: result.error });
	},

	newCode: async (event) => {
		const result = await act(event, 'admin', (db, id, actor) => regenerateCode(db, id, actor));
		return result.ok ? { codeChanged: true } : fail(403, { codeError: result.error });
	},

	promote: async (event) => {
		const result = await act(event, 'owner', (db, id, actor, form) => setCoAdmin(db, id, actor, target(form), true));
		return result.ok ? { memberChanged: true } : fail(400, { memberError: result.error });
	},

	demote: async (event) => {
		const result = await act(event, 'owner', (db, id, actor, form) => setCoAdmin(db, id, actor, target(form), false));
		return result.ok ? { memberChanged: true } : fail(400, { memberError: result.error });
	},

	transfer: async (event) => {
		const result = await act(event, 'owner', (db, id, actor, form) => transferOwnership(db, id, actor, target(form), form.get('confirmName')));
		return result.ok ? { memberChanged: true } : fail(400, { memberError: result.error });
	},

	/** A one-time sign-in code for a member who lost their PIN and every device (D48), shown once. */
	signInCode: async (event) => {
		const db = getDb();
		const { groupId } = event.params;
		const { actor } = await requireRole(event, db, groupId, 'admin');
		const userId = target(await event.request.formData());
		const made = await makeSignInCode(db, groupId, actor, userId, Date.now());
		if (!made.ok) return fail(400, { memberError: made.error });
		event.setHeaders({ 'cache-control': 'no-store' });
		return { signInCode: { userId, name: made.name, code: formatSignInCode(made.code), expiresAt: made.expiresAt } };
	},

	merge: async (event) => {
		const result = await act(event, 'admin', (db, id, actor, form) =>
			mergeMember(db, id, actor, { oldId: target(form), newId: String(form.get('intoId') ?? '') })
		);
		return result.ok ? { merged: true } : fail(400, { memberError: result.error });
	},

	/** Guest plays to a member (D37): the chosen plays and nights of the names they used as a guest. */
	guestPlays: async (event) => {
		const db = getDb();
		const { groupId } = event.params;
		const { actor } = await requireRole(event, db, groupId, 'admin');
		const form = await event.request.formData();
		const result = await linkGuestPlays(db, groupId, actor, {
			userId: target(form),
			names: form.getAll('name').map(String),
			playIds: form.getAll('play').map(String),
			nightIds: form.getAll('night').map(String)
		});
		if (!result.ok) return fail(400, { memberError: result.error });
		const name = (await one<{ name: string }>(db, 'SELECT name FROM users WHERE id = ?1', target(form)))?.name ?? 'them';
		return { guestLinked: { name, plays: result.plays, nights: result.nights, skipped: result.skipped } };
	},

	// Members who've been away (D86): the setting, and marking one as around.
	away: async (event) => {
		const result = await act(event, 'admin', (db, id, actor, form) =>
			setAway(db, id, actor, { away: form.get('away'), months: form.get('awayMonths'), hides: form.get('awayHides') }, Date.now())
		);
		return result.ok ? { awaySaved: true } : fail(400, { awayError: result.error });
	},

	around: async (event) => {
		const result = await act(event, 'admin', (db, id, actor, form) => markAround(db, id, actor, target(form), Date.now()));
		return result.ok ? { memberChanged: true } : fail(400, { memberError: result.error });
	},

	// New members wait to be let in (D79). Turning it off lets everyone waiting in, once the form confirms it.
	probation: async (event) => {
		const result = await act(event, 'admin', (db, id, actor, form) => setProbation(db, id, actor, form.get('probation'), form.get('letEveryoneIn') === '1'));
		return result.ok ? { probationSaved: true, letIn: 'letIn' in result ? (result.letIn ?? 0) : 0 } : fail(400, { probationError: result.error });
	},

	letIn: async (event) => {
		const result = await act(event, 'admin', (db, id, actor, form) => letIn(db, id, actor, target(form)));
		return result.ok ? { memberChanged: true } : fail(400, { memberError: result.error });
	},

	suspend: async (event) => {
		const result = await act(event, 'admin', (db, id, actor, form) => suspendMember(db, id, actor, target(form), form.get('note')));
		return result.ok ? { memberChanged: true } : fail(400, { memberError: result.error });
	},

	reinstate: async (event) => {
		const result = await act(event, 'admin', (db, id, actor, form) => reinstateMember(db, id, actor, target(form)));
		return result.ok ? { memberChanged: true } : fail(400, { memberError: result.error });
	},

	remove: async (event) => {
		const result = await act(event, 'admin', (db, id, actor, form) => removeMember(db, id, actor, target(form)));
		return result.ok ? { memberChanged: true } : fail(400, { memberError: result.error });
	},

	claim: async (event) => {
		const result = await act(event, 'admin', (db, id, actor) => claimOwnership(db, id, actor, Date.now(), event.locals.config.ownerAwayDays));
		return result.ok ? { claimed: true } : fail(400, { claimError: result.error });
	},

	archive: async (event) => {
		const result = await act(event, 'admin', (db, id, actor) => archiveGroup(db, id, actor, Date.now(), event.locals.config.ownerAwayDays));
		return result.ok ? { archived: true } : fail(400, { archiveError: result.error });
	},

	restore: async (event) => {
		const result = await act(event, 'admin', (db, id, actor) => restoreGroup(db, id, actor, Date.now(), event.locals.config.ownerAwayDays), { allowArchived: true });
		return result.ok ? { restored: true } : fail(400, { archiveError: result.error });
	},

	delete: async (event) => {
		const db = getDb();
		const { groupId } = event.params;
		// The owner can delete a suspended group (TECH.md "Authorization").
		const { actor, group } = await requireRole(event, db, groupId, 'owner', { allowSuspended: true, allowArchived: true });
		const result = await deleteGroup(db, groupId, actor, (await event.request.formData()).get('confirmName'));
		if (!result.ok) return fail(400, { deleteError: result.error });
		// Your account says it's done, by name, since the group is gone from every list.
		redirect(303, `/me?deleted=${encodeURIComponent(group.name)}`);
	}
};
