// BGG details older than 30 days, fetched again (D80). The shelf calls this in the background when it
// opens; nobody waits on it and nothing shows, so every answer is quiet, failures included.
import { getBggClient } from '#lib/server/bgg/client.ts';
import { bggFailure } from '#lib/server/bgg/http.ts';
import { jsonError, refuseInactive } from '#lib/server/http.ts';
import { refreshDue, refreshGames } from '#lib/server/refresh.ts';
import { one, run } from '#lib/server/db.ts';
import { getDb } from '#lib/server/platform.ts';
import { INSTANCE, LIMITS, take } from '#lib/server/ratelimit.ts';
import type { RequestHandler } from './$types';

/** How long after a batch that failed the group's games are looked at again. */
const RETRY_MS = 3_600_000;

const quiet = (body: { refreshed: number; reason?: string }) => Response.json(body, { headers: { 'cache-control': 'no-store' } });

export const POST: RequestHandler = async (event) => {
	if (!event.locals.user) return jsonError(401, 'Sign in on this device first.');
	const body = (await event.request.json().catch(() => ({}))) as { groupId?: unknown };
	if (typeof body.groupId !== 'string' || body.groupId === '') return jsonError(400, 'Which group?');
	const db = getDb();
	// A member who can fill their shelf from this group (D79), in a group that isn't the demo, archived or suspended.
	const refused = await refuseInactive(event, db, body.groupId);
	if (refused) return refused;
	const client = getBggClient(event.locals.config, db, event.url.origin, 'bulk');
	if (!client) return quiet({ refreshed: 0, reason: 'off' });

	const now = Date.now();
	// Nothing turns 30 days old before this (D82): one row, where finding the group's games costs thousands.
	const due = await one<{ at: number }>(db, 'SELECT next_refresh_at AS at FROM groups WHERE id = ?1', body.groupId);
	if (due && now < due.at) return quiet({ refreshed: 0 });
	// One batch per 10 minutes across the instance, taken before looking, so the shelves that open
	// meanwhile don't each pay for the search; the next one after that carries on.
	if (!(await take(db, now, [INSTANCE, LIMITS.bggRefresh])).ok) return quiet({ refreshed: 0, reason: 'later' });
	const { games, nextAt } = await refreshDue(db, body.groupId, now);
	const lookAgain = (at: number) => run(db, 'UPDATE groups SET next_refresh_at = ?1 WHERE id = ?2', at, body.groupId);
	if (games.length === 0) {
		await lookAgain(nextAt);
		return quiet({ refreshed: 0 });
	}
	// `nextAt` counts on this batch arriving. Until it has, look again in an hour: soon enough after a busy
	// moment, and a BGG that keeps failing doesn't cost the search every ten minutes.
	await lookAgain(Math.min(nextAt, now + RETRY_MS));
	try {
		const refreshed = await refreshGames(db, client, games, now);
		await lookAgain(nextAt);
		return quiet({ refreshed });
	} catch (e) {
		return bggFailure(e);
	}
};
