// Creating and joining groups. The caller resolves who the person is (existing session, or a
// new person whose statements are passed in) so these run as one batch.
import { generateCode, generateLinkKey } from './codes.ts';
import { bumpCatalogForGroup, shelfSizeSql } from './catalog.ts';
import { one, readAll, rowsOf, stmt, type DB } from './db.ts';

export function cleanGroupName(raw: unknown): string | null {
	if (typeof raw !== 'string') return null;
	const name = raw.replace(/\s+/g, ' ').trim();
	if (name.length < 1 || name.length > 60 || /\p{C}/u.test(name)) return null;
	return name;
}

export async function ownedGroupCount(db: DB, userId: string): Promise<number> {
	const row = await one<{ n: number }>(db, "SELECT COUNT(*) AS n FROM memberships WHERE user_id = ?1 AND role = 'owner'", userId);
	return row?.n ?? 0;
}

/**
 * Creates a group owned by `userId`. `before` holds statements that must run first in the same
 * batch (creating a new person). Retries with a fresh code on the rare collision.
 */
export async function createGroup(
	db: DB,
	opts: { userId: string; name: string; now: number; before?: D1PreparedStatement[] }
): Promise<{ groupId: string; code: string }> {
	for (let attempt = 0; attempt < 5; attempt++) {
		const groupId = crypto.randomUUID();
		const code = generateCode();
		try {
			await db.batch([
				...(opts.before ?? []),
				stmt(db, 'INSERT INTO groups (id, name, code, link_key, created_at) VALUES (?1, ?2, ?3, ?4, ?5)', groupId, opts.name, code, generateLinkKey(), opts.now),
				stmt(
					db,
					"INSERT INTO memberships (group_id, user_id, role, joined_at, last_seen_at) VALUES (?1, ?2, 'owner', ?3, ?3)",
					groupId,
					opts.userId,
					opts.now
				)
			]);
			return { groupId, code };
		} catch (error) {
			if (!String(error).includes('UNIQUE') || !String(error).includes('code')) throw error;
		}
	}
	throw new Error('Could not generate a unique group code');
}

export type JoinTarget = {
	id: string;
	name: string;
	memberCount: number;
	isDemo: boolean;
	suspended: boolean;
	archived?: boolean;
	linkKey?: string | null;
	/** People who join wait to be let in (D79). */
	probation?: boolean;
};

export async function findGroupByCode(db: DB, code: string): Promise<JoinTarget | null> {
	const row = await one<{
		id: string;
		name: string;
		is_demo: number;
		suspended_at: number | null;
		archived_at: number | null;
		member_count: number;
		link_key: string | null;
		probation: number;
	}>(
		db,
		`SELECT g.id, g.name, g.is_demo, g.suspended_at, g.archived_at, g.link_key, g.probation, (SELECT COUNT(*) FROM memberships m WHERE m.group_id = g.id) AS member_count
		 FROM groups g WHERE g.code = ?1`,
		code
	);
	if (!row) return null;
	return {
		id: row.id,
		name: row.name,
		isDemo: row.is_demo === 1,
		suspended: row.suspended_at != null,
		archived: row.archived_at != null,
		memberCount: row.member_count,
		linkKey: row.link_key,
		probation: row.probation === 1
	};
}

export type JoinRefusal = 'demo' | 'suspended' | 'archived' | 'full';

export function joinRefusal(target: JoinTarget, maxMembers: number): JoinRefusal | null {
	if (target.isDemo) return 'demo';
	if (target.suspended) return 'suspended';
	if (target.archived) return 'archived';
	if (target.memberCount >= maxMembers) return 'full';
	return null;
}

export async function isMember(db: DB, groupId: string, userId: string): Promise<boolean> {
	return (await one(db, 'SELECT 1 AS x FROM memberships WHERE group_id = ?1 AND user_id = ?2', groupId, userId)) != null;
}

/**
 * Goes before deleting a membership when someone leaves or is removed: a suspension it carries is kept,
 * so joining the group again with its code brings it back instead of making them a full member (D90).
 */
export function keepSuspensionStatement(db: DB, groupId: string, userId: string): D1PreparedStatement {
	return stmt(
		db,
		`INSERT INTO kept_suspensions (group_id, user_id, suspended_at, suspended_by, suspended_note)
		 SELECT group_id, user_id, suspended_at, suspended_by, suspended_note FROM memberships
		 WHERE group_id = ?1 AND user_id = ?2 AND suspended_at IS NOT NULL
		 ON CONFLICT (group_id, user_id) DO UPDATE SET suspended_at = excluded.suspended_at, suspended_by = excluded.suspended_by, suspended_note = excluded.suspended_note`,
		groupId,
		userId
	);
}

export async function joinGroup(
	db: DB,
	opts: { groupId: string; userId: string; now: number; before?: D1PreparedStatement[]; after?: D1PreparedStatement[] }
): Promise<void> {
	await db.batch([
		...(opts.before ?? []),
		// In a group with probation on, they wait to be let in (D79); the group's setting is read in the
		// same statement, so a change between the page and the post can't slip past it. Someone who left
		// while suspended comes back suspended, as they were (D90).
		stmt(
			db,
			`INSERT INTO memberships (group_id, user_id, role, joined_at, last_seen_at, waiting_since, suspended_at, suspended_by, suspended_note)
			 SELECT ?1, ?2, 'member', ?3, ?3, CASE WHEN g.probation = 1 THEN ?3 END, k.suspended_at, k.suspended_by, k.suspended_note
			 FROM groups g LEFT JOIN kept_suspensions k ON k.group_id = g.id AND k.user_id = ?2
			 WHERE g.id = ?1
			 ON CONFLICT DO NOTHING`,
			opts.groupId,
			opts.userId,
			opts.now
		),
		stmt(db, 'DELETE FROM kept_suspensions WHERE group_id = ?1 AND user_id = ?2', opts.groupId, opts.userId),
		...(opts.after ?? []),
		bumpCatalogForGroup(db, opts.groupId)
	]);
}

/** Records that a member used the group, at most once an hour (one write per member per hour). */
/** A visit: `last_seen_at` moves on, and a member who was away has their games back on the shelf (D86). */
export async function touchLastSeen(db: DB, groupId: string, userId: string, now: number): Promise<void> {
	await db
		.prepare('UPDATE memberships SET last_seen_at = ?1, off_shelf = 0 WHERE group_id = ?2 AND user_id = ?3 AND last_seen_at < ?4')
		.bind(now, groupId, userId, now - 3_600_000)
		.run();
}

/** How many games are on a group's shelf (each game once, however many members own it), as last kept (D82). */
export async function groupGameCount(db: DB, groupId: string): Promise<number> {
	const row = await one<{ n: number }>(db, shelfSizeSql('?1'), groupId);
	return row?.n ?? 0;
}

export type GroupGlance = {
	games: number;
	/** The members' colour indexes in join order, which is colour order. */
	colors: number[];
	/** Nights from `from` on, soonest first; the page picks the next one by the viewer's clock. */
	nights: Array<{ name: string; nightOn: string; startsAt: string | null }>;
};

/** The person's groups for the home page's cards: theirs, apart from the demo. Up to 90. */
const GLANCE_GROUPS = `SELECT gm.group_id FROM memberships gm JOIN groups gg ON gg.id = gm.group_id WHERE gm.user_id = ?1 AND gg.is_demo = 0 LIMIT 90`;

/**
 * What the home page shows on each of a person's group cards: shelf size, the members' colours and
 * the coming nights. Three queries for all their groups together, never one per group.
 */
export async function groupGlances(db: DB, userId: string, from: string): Promise<Map<string, GroupGlance>> {
	return assembleGlances(await readAll(db, groupGlancesReads(db, userId, from)));
}

/** groupGlances' reads, to share a round trip with others (`readAll`, D59, D65); then `assembleGlances`. */
export function groupGlancesReads(db: DB, userId: string, from: string) {
	return {
		// As last kept with the catalog (D82): counted from the shelf, 4,000 rows a group at the planned scale.
		glanceGames: rowsOf<{ group_id: string; n: number }>(db, shelfSizeSql(GLANCE_GROUPS), userId),
		glanceMembers: rowsOf<{ group_id: string; color_index: number | null }>(
			db,
			`SELECT group_id, color_index FROM memberships WHERE group_id IN (${GLANCE_GROUPS})`,
			userId
		),
		glanceNights: rowsOf<{ group_id: string; name: string; night_on: string; starts_at: string | null }>(
			db,
			`SELECT group_id, name, night_on, starts_at FROM game_nights
			 WHERE group_id IN (${GLANCE_GROUPS}) AND night_on >= ?2 ORDER BY night_on, starts_at`,
			userId,
			from
		)
	};
}

export function assembleGlances(r: {
	glanceGames: Array<{ group_id: string; n: number }>;
	glanceMembers: Array<{ group_id: string; color_index: number | null }>;
	glanceNights: Array<{ group_id: string; name: string; night_on: string; starts_at: string | null }>;
}): Map<string, GroupGlance> {
	const glances = new Map<string, GroupGlance>();
	const glance = (id: string) => {
		let g = glances.get(id);
		if (!g) glances.set(id, (g = { games: 0, colors: [], nights: [] }));
		return g;
	};
	for (const row of r.glanceGames) glance(row.group_id).games = row.n;
	for (const m of r.glanceMembers) glance(m.group_id).colors.push(m.color_index ?? 0);
	for (const g of glances.values()) g.colors.sort((a, b) => a - b);
	for (const n of r.glanceNights) {
		const g = glance(n.group_id);
		if (g.nights.length < 3) g.nights.push({ name: n.name, nightOn: n.night_on, startsAt: n.starts_at });
	}
	return glances;
}
