// Shared JSON responses for the per-person endpoints the Add page calls, so every one answers its
// errors as `{ error }`, which the page shows as it is.
import { isHttpError, type RequestEvent } from '@sveltejs/kit';
import { requireActiveMember } from './authz.ts';
import type { DB } from './db.ts';

export const jsonError = (status: number, error: string, extra: Record<string, unknown> = {}) =>
	Response.json({ error, ...extra }, { status, headers: { 'cache-control': 'no-store' } });

/**
 * `requireActiveMember` for the per-person JSON endpoints, with its refusals as `{ error }` like
 * their other errors. `groupId` is whatever the page sent; anything but a non-empty string is none.
 */
export async function refuseInactive(event: RequestEvent, db: DB, groupId: unknown, opts: { full?: boolean } = {}): Promise<Response | null> {
	try {
		await requireActiveMember(event, db, typeof groupId === 'string' && groupId !== '' ? groupId : null, opts);
		return null;
	} catch (e) {
		if (isHttpError(e)) return jsonError(e.status, e.body.message);
		throw e;
	}
}
