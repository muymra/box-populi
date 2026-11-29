// Matches up to 10 pasted lines for the add page's list panel (TECH.md "Paste a list").
import { userAgent } from '#lib/server/bgg/client.ts';
import { MATCH_CHUNK, matchLines } from '#lib/server/game-list.ts';
import { getDb } from '#lib/server/platform.ts';
import { jsonError, refuseInactive } from '#lib/server/http.ts';
import { LIMITS, take } from '#lib/server/ratelimit.ts';
import { getWikidataClient, WikidataBusyError } from '#lib/server/wikidata.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async (event) => {
	const user = event.locals.user;
	if (!user) return jsonError(401, 'Sign in on this device to add games.');
	const body = (await event.request.json().catch(() => null)) as { groupId?: unknown; lines?: unknown } | null;
	const lines = Array.isArray(body?.lines) ? body.lines.filter((l): l is string => typeof l === 'string').map((l) => l.slice(0, 500)) : [];
	if (typeof body?.groupId !== 'string' || body.groupId === '' || lines.length === 0 || lines.length > MATCH_CHUNK) return jsonError(400, `Send 1 to ${MATCH_CHUNK} lines.`);

	const db = getDb();
	const refused = await refuseInactive(event, db, body.groupId);
	if (refused) return refused;
	const userId = user.id;
	const now = Date.now();
	if (!(await take(db, now, [userId, LIMITS.listMatch])).ok) return jsonError(429, 'That’s a lot of lists. Wait ten minutes.');

	try {
		const rows = await matchLines(db, body.groupId, userId, lines, getWikidataClient(event.locals.config, userAgent(event.url.origin, event.locals.config.instanceContact)), now);
		return Response.json({ rows }, { headers: { 'cache-control': 'no-store' } });
	} catch (e) {
		if (e instanceof WikidataBusyError) return jsonError(503, `Wikidata isn’t answering right now (${e.detail.slice(0, 60)}).`, { retryAfterMs: 5000 });
		throw e;
	}
};
