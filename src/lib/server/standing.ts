// SQL for a member's standing (D79), so every query that means "a member who can take part" says it
// the same way. Waiting and suspended members can read the group but not join in.
import { one, type DB } from './db.ts';

/** A membership row, under `alias`, that's neither waiting nor suspended. */
export function fullMember(alias = 'm'): string {
	const a = alias ? `${alias}.` : '';
	return `${a}waiting_since IS NULL AND ${a}suspended_at IS NULL`;
}

/**
 * SQL for "typed-in game `game` is used in a group where person `me` isn't a full member": on the shelf
 * through someone else's copy, in a play, or on a night's bring list. Such a game can't be edited or
 * merged by them, since either changes it for that group too (D91). Their own copy doesn't count: it's
 * theirs wherever it shows. A copy whose owner is away (D86) does, because it comes back; one hidden from
 * the group doesn't (D66). That's why this joins copies to memberships itself; it never means a shelf.
 */
export function usedElsewhere(game: string, me: string): string {
	const notIn = (group: string) => `NOT EXISTS (SELECT 1 FROM memberships own_m WHERE own_m.group_id = ${group} AND own_m.user_id = ${me} AND ${fullMember('own_m')})`;
	return `(EXISTS (
	   SELECT 1 FROM copies use_c JOIN memberships use_m ON use_m.user_id = use_c.user_id
	   WHERE use_c.game_id = ${game} AND use_c.user_id <> ${me}
	     AND NOT EXISTS (SELECT 1 FROM hidden_copies use_h WHERE use_h.group_id = use_m.group_id AND use_h.user_id = use_c.user_id AND use_h.game_id = use_c.game_id)
	     AND ${notIn('use_m.group_id')})
	 OR EXISTS (SELECT 1 FROM plays use_p WHERE use_p.game_id = ${game} AND ${notIn('use_p.group_id')})
	 OR EXISTS (SELECT 1 FROM night_games use_g JOIN game_nights use_n ON use_n.id = use_g.night_id WHERE use_g.game_id = ${game} AND ${notIn('use_n.group_id')}))`;
}

/**
 * Whether this person is a full member of the group: anyone picked as host, borrower or going goes
 * through this, so someone waiting or suspended is never offered (D79). Not `groups.ts`'s `isMember`,
 * which means any membership at all.
 */
export async function isFullMember(db: DB, groupId: string, userId: string): Promise<boolean> {
	return (await one(db, `SELECT 1 AS x FROM memberships m WHERE m.group_id = ?1 AND m.user_id = ?2 AND ${fullMember()}`, groupId, userId)) != null;
}
