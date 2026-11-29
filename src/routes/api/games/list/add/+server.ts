// Adds up to 25 rows chosen from a matched list to the person's shelf (TECH.md "Paste a list").
import { ADD_CHUNK, addListItems, type AddItem } from '#lib/server/game-list.ts';
import { getDb } from '#lib/server/platform.ts';
import { jsonError, refuseInactive } from '#lib/server/http.ts';
import { positiveId } from '#lib/numbers.ts';
import type { RequestHandler } from './$types';

function toItem(raw: unknown): AddItem | null {
	const r = raw as { gameId?: unknown; line?: unknown } | null;
	const gameId = typeof r?.gameId === 'number' ? positiveId(r.gameId) : null;
	if (gameId != null) return { gameId };
	if (r && typeof r.line === 'string' && r.line.length <= 500) return { line: r.line };
	return null;
}

export const POST: RequestHandler = async (event) => {
	const user = event.locals.user;
	if (!user) return jsonError(401, 'Sign in on this device to add games.');
	const body = (await event.request.json().catch(() => null)) as { groupId?: unknown; items?: unknown } | null;
	const items = Array.isArray(body?.items) ? body.items.map(toItem) : [];
	// A group id is required: the shelf the games land on is checked in that group (refuseInactive takes '' as none).
	if (typeof body?.groupId !== 'string' || body.groupId === '' || items.length === 0 || items.length > ADD_CHUNK || items.includes(null)) {
		return jsonError(400, `Send 1 to ${ADD_CHUNK} games.`);
	}
	const db = getDb();
	const refused = await refuseInactive(event, db, body.groupId);
	if (refused) return refused;
	return Response.json(await addListItems(db, body.groupId, user.id, items as AddItem[], Date.now()), { headers: { 'cache-control': 'no-store' } });
};
