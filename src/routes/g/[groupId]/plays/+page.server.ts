import { fail, type RequestEvent } from '@sveltejs/kit';
import { requireRead, requireRole } from '#lib/server/authz.ts';
import { membersRead } from '#lib/server/catalog.ts';
import { can } from '#lib/server/permissions.ts';
import {
	cachedStandingsRead,
	canChangePlay,
	deletePlay,
	parsePlayForm,
	playYearsRead,
	playsPageRead,
	playsRead,
	playRulesRead,
	savePlay,
	setCoopRules,
	setPodiumPoints,
	setPointsByComplexity,
	standingsFor
} from '#lib/server/plays.ts';
import { beforeParam, lastDayOf, parsePeriod } from '#lib/server/log-pages.ts';
import { getDb } from '#lib/server/platform.ts';
import { standingsFromCounts } from '#lib/plays.ts';
import { assembleNights, nightListRead, nightReads } from '#lib/server/nights.ts';
import { readAll } from '#lib/server/db.ts';
import { cameList, nightPlayers } from '#lib/nights.ts';
import { nightOf } from '#lib/table/regulars.ts';
import { positiveId } from '#lib/numbers.ts';
import type { Actions, PageServerLoad } from './$types';

/** Plays on a page of the timeline, widened to whole days; "Show older" pages back (D70). */
const LISTED = 25;

export const load: PageServerLoad = async (event) => {
	const db = getDb();
	const { groupId } = event.params;
	const access = await requireRead(event, db, groupId);
	const year = new Date().getUTCFullYear();
	// This year, a past year or all time (STATUS item 45); a past year's pages stop at its end.
	const period = parsePeriod(event.url.searchParams.get('period'), year);
	const since = period.since;
	const pageBefore = beforeParam(event.url.searchParams.get('before'));
	const before = pageBefore ?? period.before;
	// Up to tomorrow, since the server's date can trail the viewer's; later nights are still plans.
	const until = lastDayOf(period) ?? new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
	// One round trip after the access check (D59, D65).
	const r = await readAll(db, {
		// The nights a play can be put on (STATUS item 42).
		nightList: nightListRead(db, groupId, Date.now()),
		// The leaderboard counted in SQL (D70) and kept until plays change (D82), and one page of the
		// timeline: its plays, whole days of them, and the nights of the same dates.
		standings: cachedStandingsRead(db, groupId, since, period.before),
		years: playYearsRead(db, groupId, year),
		page: playsPageRead(db, groupId, { since, before, until, n: LISTED }),
		plays: playsRead(db, groupId, { since, before, page: LISTED }),
		rules: playRulesRead(db, groupId, event.locals.config.defaultPoints),
		members: membersRead(db, groupId),
		...nightReads(db, groupId, { from: since, to: until, games: false, page: { before, n: LISTED } })
	});
	const { plays, rules, members } = r;
	const nights = assembleNights(r.nights, r.people, r.games);
	const me = event.locals.user;
	const actor = me && access.role && !access.readonly ? { id: me.id, role: access.role } : null;
	const memberIds = new Set(members.map((m) => m.id));
	const listed = plays.map((p) => ({ ...p, canChange: actor != null && canChangePlay(actor, p) }));

	// The history (PRD "Play log"): each night with its plays, nights where nothing was logged
	// included, and plays outside any night on their own, newest first.
	type Entry =
		| { kind: 'night'; id: string; name: string; date: string; people: number; plays: typeof listed }
		| { kind: 'plays'; date: string; plays: typeof listed };
	const entries: Entry[] = [];
	const nightEntry = new Map<string, Extract<Entry, { kind: 'night' }>>();
	// "· 5 went" counts who came (D67): anyone in a play on the night, then who was marked, or who said they'd go.
	// A page holds whole days, so every play of its nights is here.
	const playsByNight = new Map<string, typeof plays>();
	for (const p of plays) if (p.night) playsByNight.set(p.night.id, [...(playsByNight.get(p.night.id) ?? []), p]);
	for (const n of nights) {
		const came = cameList(n, memberIds, nightPlayers(playsByNight.get(n.id) ?? []));
		const entry = { kind: 'night' as const, id: n.id, name: n.name, date: n.nightOn, people: came.members.length + came.guests.length, plays: [] as typeof listed };
		nightEntry.set(n.id, entry);
		entries.push(entry);
	}
	for (const p of listed) {
		const entry = p.night ? nightEntry.get(p.night.id) : undefined;
		if (entry) entry.plays.push(p);
		else {
			const last = entries.at(-1);
			if (last?.kind === 'plays' && last.date === p.playedOn) last.plays.push(p);
			else entries.push({ kind: 'plays', date: p.playedOn, plays: [p] });
		}
	}
	entries.sort((a, b) => b.date.localeCompare(a.date) || (a.kind === 'night' ? -1 : 1));
	// Earlier years for the select at the switch's end: from the first year anyone played here up to the
	// year before last ("2025" has its own link when it had plays).
	const firstYear = r.years.first ? Number(r.years.first.slice(0, 4)) : year;
	const earlierYears: number[] = [];
	for (let y = year - 2; y >= firstYear; y--) earlierYears.push(y);
	return {
		nightList: r.nightList,
		period: period.key,
		periodLabel: period.label,
		year,
		lastYear: r.years.lastYear,
		earlierYears,
		rules,
		standings: standingsFromCounts(await standingsFor(db, r.standings), rules),
		entries,
		totalPlays: r.page.plays,
		nightCount: r.page.nights,
		before: pageBefore ?? null,
		// "Show older" pages back from this page's first date while anything older is left in the period.
		older: r.page.older ? r.page.start : null,
		canSetPoints: actor != null && can(actor.role, 'set_points'),
		isMember: me != null && access.role != null
	};
};

/** The newest date a play can have: the server's tonight plus a day, since people are ahead of UTC. */
const latestDate = (now = Date.now()) => nightOf(now + 30 * 60 * 60 * 1000);

/** An action's start: the database and `requireRole` on the group, with the caller as actor. */
async function asRole(event: RequestEvent<{ groupId: string }>, min: 'member' | 'admin') {
	const db = getDb();
	const { groupId } = event.params;
	const { actor } = await requireRole(event, db, groupId, min);
	return { db, groupId, actor, form: await event.request.formData() };
}

/** `logPlay` and `editPlay`, which the game and night pages post here too: the form carries `gameId`, and `playId` when editing. */
async function savePlayAction(event: RequestEvent<{ groupId: string }>) {
	const { db, groupId, actor, form } = await asRole(event, 'member');
	const gameId = positiveId(form.get('gameId'));
	const playId = String(form.get('playId') ?? '') || undefined;
	if (gameId == null) return fail(400, { playError: 'Pick a game.', playId });
	const parsed = parsePlayForm(form, latestDate());
	if (!parsed.ok) return fail(400, { playError: parsed.error, playId });
	const saved = await savePlay(db, groupId, actor, gameId, parsed.value, playId);
	if (!saved.ok) return fail(400, { playError: saved.error, playId });
	return { playSaved: saved.value };
}

export const actions: Actions = {
	logPlay: savePlayAction,
	editPlay: savePlayAction,
	deletePlay: async (event) => {
		const { db, groupId, actor, form } = await asRole(event, 'member');
		const playId = String(form.get('playId') ?? '');
		const result = await deletePlay(db, groupId, actor, playId);
		return result.ok ? { playDeleted: true } : fail(403, { playError: result.error, playId });
	},
	points: async (event) => {
		const { db, groupId, actor, form } = await asRole(event, 'admin');
		const result = await setPodiumPoints(db, groupId, actor, form.get('points'));
		return result.ok ? { pointsSaved: true } : fail(400, { pointsError: result.error });
	},
	/** What a co-op win scores and whether it counts as a win (D71); the same people as the points. */
	coop: async (event) => {
		const { db, groupId, actor, form } = await asRole(event, 'admin');
		const result = await setCoopRules(db, groupId, actor, { points: form.get('coopPoints'), counts: form.get('coopCounts') });
		return result.ok ? { coopSaved: true } : fail(400, { coopError: result.error });
	},
	/** Whether points follow each game's complexity (D89); the same people as the points. */
	complexity: async (event) => {
		const { db, groupId, actor, form } = await asRole(event, 'admin');
		const result = await setPointsByComplexity(db, groupId, actor, form.get('byComplexity'));
		return result.ok ? { complexitySaved: true } : fail(400, { complexityError: result.error });
	}
};
