// When each game on the group's shelf was last played there and who has it as a favourite, as JSON with
// an ETag from `groups.marks_version` (D90). Apart from the catalog, so a play or a heart doesn't make
// every member download the whole catalog again; the browser adds them to it. Same rules as the
// catalog: this app's own pages only, session or demo group, no CORS headers.
import { readGroup } from '#lib/server/authz.ts';
import { marksJson } from '#lib/server/catalog.ts';
import { getDb } from '#lib/server/platform.ts';
import { version as build } from '$app/env';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
	const db = getDb();
	const { groupId } = event.params;
	const { extras } = await readGroup(event, db, groupId);
	// The favourites follow the shelf (D66), so a change to either counts. Both counters only go up, so
	// their sum is new whenever one of them moves.
	const version = extras.marksVersion + extras.catalogVersion;
	// Weak and compared without the W/, as the catalog's is (D82, D90).
	const tag = `"${groupId}.m${version}.${build}"`;
	const headers = { etag: `W/${tag}`, 'cache-control': 'private, no-cache', vary: 'cookie' };
	if (event.request.headers.get('if-none-match')?.replace(/^W\//, '') === tag) {
		return new Response(null, { status: 304, headers });
	}
	return new Response(await marksJson(db, groupId, version), { headers: { ...headers, 'content-type': 'application/json' } });
};
