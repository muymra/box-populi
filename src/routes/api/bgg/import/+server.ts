// Step 1 of the import: preview a BGG collection. Stores nothing; the username is not kept.
import { getBggClient } from '#lib/server/bgg/client.ts';
import { bggFailure, OFF_MESSAGE } from '#lib/server/bgg/http.ts';
import { jsonError, refuseInactive } from '#lib/server/http.ts';
import { cleanBggUsername, fetchCollection, previewItems, shelfNotInCollection } from '#lib/server/importer.ts';
import { getDb } from '#lib/server/platform.ts';
import { LIMITS, take } from '#lib/server/ratelimit.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async (event) => {
	const user = event.locals.user;
	if (!user) return jsonError(401, 'Sign in on this device first.');
	const body = (await event.request.json().catch(() => ({}))) as { username?: unknown; groupId?: unknown };
	const username = cleanBggUsername(body.username);
	if (!username) return jsonError(400, 'That doesn’t look like a BoardGameGeek username.');

	const db = getDb();
	const refused = await refuseInactive(event, db, body.groupId);
	if (refused) return refused;
	const client = getBggClient(event.locals.config, db, event.url.origin, 'bulk');
	if (!client) return jsonError(503, OFF_MESSAGE);

	const now = Date.now();
	if (!(await take(db, now, [user.id, LIMITS.bggImport])).ok) return jsonError(429, 'Too many imports in a row. Wait ten minutes.');

	try {
		// One BGG request per call: while BGG prepares the collection, the page asks again every 5 seconds.
		const result = await fetchCollection(client, username, 1);
		if (result.status === 'pending') return Response.json({ status: 'pending' }, { status: 202 });
		if (result.status === 'not_found') return jsonError(404, `BoardGameGeek has no user called “${username}”.`);
		// Games on the shelf the collection doesn't list, offered for removal. Not for an empty
		// collection: that's more likely a wrong or private username than a sold-off shelf.
		const missing = result.items.length ? await shelfNotInCollection(db, user.id, result.items) : [];
		return Response.json({ status: 'ready', items: await previewItems(db, user.id, result.items), missing }, { headers: { 'cache-control': 'no-store' } });
	} catch (e) {
		return bggFailure(e);
	}
};
