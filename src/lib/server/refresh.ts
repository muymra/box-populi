// BGG details older than 30 days, fetched again (D80). Pages Functions run no scheduled jobs, so the
// shelf asks in the background when someone opens it, and each request refreshes up to 20 of that
// group's games in one `thing` call, like the hydrate loop does for new ones. Carlo's BGG application
// promised results refreshed at most every 30 days, so that's the floor, never a target to beat.
import { all, stmt, type DB } from './db.ts';
import { onShelf } from './shelf.ts';
import { bumpCatalogForGames } from './catalog.ts';
import { thingRow, upsertThingStatement, type ThingRow } from './games.ts';
import { THINGS_PER_REQUEST, type BggClient } from './bgg/types.ts';

export const REFRESH_DAYS = 30;
const REFRESH_MS = REFRESH_DAYS * 86_400_000;

/** BGG's games with details, the ones the refresh fetches again (D80); `games_refresh_order` has these conditions word for word. */
const REFRESHABLE = "g.source = 'bgg' AND g.is_manual = 0 AND g.bgg_id IS NOT NULL AND g.fetched_at IS NOT NULL";

/** How many of the instance's BGG games, oldest details first, the walk looks at before gathering the group's instead. */
export const WALK = 250;

/**
 * The walk (D90): the instance's BGG games with the oldest details, along `games_refresh_order`, kept
 * when the group has them. ?1 the group, ?2 how many to keep, ?3 how far to walk. Every game of the
 * group older than the last one kept was walked past, so when it keeps ?2 they're the group's oldest.
 * The wishes start from the game (CROSS JOIN): from the group's members, each game read every member.
 */
export const WALK_SQL = `WITH walked AS (
	   SELECT g.id, g.bgg_id, g.fetched_at FROM games g INDEXED BY games_refresh_order
	   WHERE ${REFRESHABLE} ORDER BY g.fetched_at, g.id LIMIT ?3
	 )
	 SELECT w.id, w.bgg_id, w.fetched_at FROM walked w
	 WHERE ${onShelf('?1', 'w.id')}
	    OR EXISTS (SELECT 1 FROM wishlist x CROSS JOIN memberships m WHERE x.game_id = w.id AND m.user_id = x.user_id AND m.group_id = ?1)
	    OR EXISTS (SELECT 1 FROM night_games ng JOIN game_nights n ON n.id = ng.night_id WHERE ng.game_id = w.id AND n.group_id = ?1)
	 ORDER BY w.fetched_at, w.id LIMIT ?2`;

/** The group's games gathered first, then the oldest: the walk's fallback. ?1 the group, ?2 how many. */
const GATHER_SQL = `WITH here(id) AS (
	   SELECT game_id FROM group_copies WHERE group_id = ?1
	   UNION SELECT w.game_id FROM wishlist w JOIN memberships m ON m.user_id = w.user_id WHERE m.group_id = ?1
	   UNION SELECT ng.game_id FROM night_games ng JOIN game_nights n ON n.id = ng.night_id WHERE n.group_id = ?1
	 )
	 SELECT g.id, g.bgg_id, g.fetched_at FROM here JOIN games g ON g.id = here.id
	 WHERE ${REFRESHABLE}
	 ORDER BY g.fetched_at, g.id LIMIT ?2`;

/**
 * The group's BGG games, oldest details first: on its shelf (less copies hidden from it, D66), on its
 * members' wishlists, or on its game nights' bring lists (D80). Typed-in and Wikidata games aren't
 * BGG's, and a stub still waiting for its first details is the hydrate loop's. One more than a request's
 * worth, so `refreshDue` can tell when the next one turns REFRESH_DAYS old. The walk finds them in about
 * 150 rows when the group has many of the instance's oldest games, as a big shelf catching up does; when
 * it hasn't found enough within WALK games (a small shelf, or another group's older games in the way),
 * the group's games are gathered instead, as before (D90).
 */
async function oldestDetails(db: DB, groupId: string): Promise<Array<{ id: number; bgg_id: number; fetched_at: number }>> {
	const want = THINGS_PER_REQUEST + 1;
	const walked = await all<{ id: number; bgg_id: number; fetched_at: number }>(db, WALK_SQL, groupId, want, WALK);
	return walked.length === want ? walked : all(db, GATHER_SQL, groupId, want);
}

/**
 * The group's games whose details are older than REFRESH_DAYS, at most one `thing` request's worth,
 * and when to look again (`groups.next_refresh_at`, D82): when the oldest game left turns REFRESH_DAYS
 * old, or at once while more are stale. Gathering the group's games reads about 19,400 rows at the
 * planned scale, so the endpoint asks only once that time has come, about once a month per group,
 * instead of on every shelf opened. A game added since with older details waits until then.
 */
export async function refreshDue(db: DB, groupId: string, now: number): Promise<{ games: Array<{ id: number; bggId: number }>; nextAt: number }> {
	const rows = await oldestDetails(db, groupId);
	const cutoff = now - REFRESH_MS;
	const stale = rows.filter((r) => r.fetched_at < cutoff).slice(0, THINGS_PER_REQUEST);
	const left = rows.slice(stale.length);
	const nextAt = left.length === 0 ? now + REFRESH_MS : Math.max(now, left[0].fetched_at + REFRESH_MS);
	return { games: stale.map((r) => ({ id: r.id, bggId: r.bgg_id })), nextAt };
}

/** The columns of a game the catalog shows (`toCatalogGame`); a change to any other is the game page's alone. */
const SHOWN: ReadonlyArray<keyof ThingRow> = [
	'name',
	'search_text',
	'year',
	'thumb_url',
	'min_players',
	'max_players',
	'best_mask',
	'rec_mask',
	'poll_source',
	'min_playtime',
	'max_playtime',
	'weight',
	'mechanics',
	'categories',
	'base_bgg_ids',
	'is_expansion'
];

/**
 * Fetches these games' details again and writes what changed, as the first fetch did. Only the shared
 * `games` row changes; copies, corrections, plays and marks are members' and stay. Most games come back
 * as they were: those only have their date moved on, and only a game whose shown details changed bumps
 * the catalogs of the groups with a copy, which every member's shelf then downloads again (D90). A game
 * BGG no longer returns keeps the details it had, and its date moves on so it isn't asked about again
 * for another REFRESH_DAYS.
 */
export async function refreshGames(db: DB, client: BggClient, games: Array<{ id: number; bggId: number }>, now: number): Promise<number> {
	if (games.length === 0) return 0;
	const things = await client.things(games.map((g) => g.bggId));
	const touch = (id: number) => stmt(db, "UPDATE games SET fetched_at = ?1 WHERE id = ?2 AND source = 'bgg' AND is_manual = 0", now, id);
	if (things.length === 0) {
		await db.batch(games.map((g) => touch(g.id)));
		return 0;
	}
	const idOf = new Map(games.map((g) => [g.bggId, g.id]));
	const columns = Object.keys(thingRow(things[0])) as Array<keyof ThingRow>;
	const stored = new Map(
		(await all<ThingRow & { id: number }>(db, `SELECT id, ${columns.join(', ')} FROM games WHERE id IN (SELECT value FROM json_each(?1))`, JSON.stringify([...idOf.values()]))).map(
			(r) => [r.id, r]
		)
	);
	const writes: D1PreparedStatement[] = [];
	const shownChanged: number[] = [];
	for (const t of things) {
		const id = idOf.get(t.bggId);
		const before = id == null ? undefined : stored.get(id);
		const after = thingRow(t);
		const differs = (cols: ReadonlyArray<keyof ThingRow>) => before == null || cols.some((c) => before[c] !== (after[c] ?? null));
		writes.push(id != null && !differs(columns) ? touch(id) : upsertThingStatement(db, t, now));
		if (id != null && differs(SHOWN)) shownChanged.push(id);
	}
	const found = new Set(things.map((t) => t.bggId));
	for (const g of games) if (!found.has(g.bggId)) writes.push(touch(g.id));
	if (shownChanged.length) writes.push(bumpCatalogForGames(db, shownChanged));
	await db.batch(writes);
	return things.length;
}

