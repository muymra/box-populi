// SQL for a member's standing (D79), so every query that means "a member who can take part" says it
// the same way. Waiting and suspended members can read the group but not join in.
import { one, type DB } from './db.ts';

/** A membership row, under `alias`, that's neither waiting nor suspended. */
export function fullMember(alias = 'm'): string {
	const a = alias ? `${alias}.` : '';
	return `${a}waiting_since IS NULL AND ${a}suspended_at IS NULL`;
}

/**
 * Whether this person is a full member of the group: anyone picked as host, borrower or going goes
 * through this, so someone waiting or suspended is never offered (D79). Not `groups.ts`'s `isMember`,
 * which means any membership at all.
 */
export async function isFullMember(db: DB, groupId: string, userId: string): Promise<boolean> {
	return (await one(db, `SELECT 1 AS x FROM memberships m WHERE m.group_id = ?1 AND m.user_id = ?2 AND ${fullMember()}`, groupId, userId)) != null;
}
