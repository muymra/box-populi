import { beforeEach, describe, expect, it } from 'vitest';
import { createTestDb } from './testing/d1.ts';
import { all, deleteGroupStatements, deletePersonStatements, one, readAll, run } from './db.ts';
import { deletePlay, loadPlays, parsePlayForm, playOutcomesRead, playsPageRead, playsRead, playRules, savePlay, setCoopRules, setPodiumPoints, setPointsByComplexity, playYearsRead, standingsRead, cachedStandingsRead, standingsFor, cachedOutcomesRead, outcomesFor, LEVEL_OR_ONE, yearStart, addCounts, type CachedStandings } from './plays.ts';
import type { Actor } from './permissions.ts';
import { complexityLevel } from '#lib/catalog/buckets.ts';
import { assembleNights, nightReads } from './nights.ts';
import { marksJson } from './catalog.ts';
import type { CatalogMarks } from '#lib/catalog/types.ts';
import {
	csvField,
	fillPlaces,
	isTeamPlay,
	isWin,
	ordinal,
	teamsOf,
	parsePoints,
	placesFromScores,
	playPoints,
	playsCsv,
	seatPoints,
	standings,
	standingsFromCounts,
	DEFAULT_PLAY_RULES,
	type Play,
	type PlayPlayer,
	type PlayRules,
	type StandingCounts
} from '#lib/plays.ts';

/** The default rules with other podium points. */
const scored = (points: number[]): PlayRules => ({ ...DEFAULT_PLAY_RULES, points });
/** The kept-count tests' today, so "this year" is 2026 whenever they run. */
const IN_2026 = Date.parse('2026-11-29T12:00:00Z');
/** Whether every part of a kept period is current. */
const isKept = (c: CachedStandings) => c.parts.every((p) => p.value != null);

describe('play rules', () => {
	it('ranks scores with shared places, low or high, and puts missing scores last', () => {
		expect(placesFromScores([10, 30, 30, 5], false)).toEqual([3, 1, 1, 4]);
		expect(placesFromScores([10, 30, 5], true)).toEqual([2, 3, 1]);
		expect(placesFromScores([10, null, 20], false)).toEqual([2, 3, 1]);
	});
	it('lists a team play’s teams in finishing order, then by number (D87)', () => {
		const seat = (userId: string, team: number, place: number) => ({ userId, guestName: null, place, score: null, team });
		const teams = teamsOf([seat('ada', 1, 2), seat('bo', 2, 1), seat('cy', 3, 2), seat('dee', 2, 1), seat('eve', 1, 2)]);
		expect(teams.map((t) => [t.team, t.place, t.players.map((p) => p.userId)])).toEqual([
			[2, 1, ['bo', 'dee']],
			[1, 2, ['ada', 'eve']],
			[3, 2, ['cy']]
		]);
		expect(isTeamPlay([seat('ada', 1, 1)])).toBe(true);
		const plain: PlayPlayer = { userId: 'ada', guestName: null, place: 1, score: null };
		expect(isTeamPlay([plain])).toBe(false);
	});
	it('puts unplaced players after the last place given', () => {
		expect(fillPlaces([1, null, null])).toEqual([1, 2, 2]);
		expect(fillPlaces([null, 2, 1])).toEqual([3, 2, 1]);
	});
	it('never scores last place or a draw, and gives ties their place’s points', () => {
		expect(playPoints([1, 2, 3], [3, 2, 1])).toEqual([3, 2, 0]);
		expect(playPoints([1, 2], [3, 2, 1])).toEqual([3, 0]);
		expect(playPoints([1, 1, 3], [3, 2, 1])).toEqual([3, 3, 0]);
		expect(playPoints([1, 1], [3, 2, 1])).toEqual([0, 0]);
		expect(playPoints([1, 2, 3, 4, 5, 6], [3, 2, 1])).toEqual([3, 2, 1, 0, 0, 0]);
	});
	it('counts a win only when someone finished below', () => {
		expect(isWin(1, [1, 2])).toBe(true);
		expect(isWin(1, [1, 1])).toBe(false);
		expect(isWin(2, [1, 2])).toBe(false);
	});
	it('reads a points setting', () => {
		expect(parsePoints('3, 2, 1')).toEqual([3, 2, 1]);
		expect(parsePoints('5 3 1 0')).toEqual([5, 3, 1, 0]);
		expect(parsePoints('')).toBeNull();
		expect(parsePoints('1,2,3,4,5,6')).toBeNull();
		expect(parsePoints('3, -1')).toBeNull();
		expect(parsePoints('2.5')).toBeNull();
	});
	it('writes ordinals', () => {
		expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 101].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '101st']);
	});

	const play = (over: Partial<Play>): Play => ({
		id: 'p',
		gameId: 1,
		gameName: 'Alpha',
		bggId: null,
		gameSource: 'manual',
		playedOn: '2026-11-07',
		coop: null,
		players: [],
		...over
	});
	const p = (userId: string | null, place: number | null, guestName: string | null = null, score: number | null = null) => ({ userId, guestName, place, score });

	it('builds standings from members only, a co-op win a win and 1 point each, a loss neither', () => {
		const plays = [
			play({ players: [p('ada', 1), p('bo', 2), p(null, 3, 'Sam')] }),
			play({ players: [p('bo', 1), p('ada', 2)] }),
			play({ players: [p('bo', 1), p('ada', 2), p('gone', 3)] }),
			play({ coop: 'won', players: [p('ada', null), p('bo', null)] }),
			play({ coop: 'lost', players: [p('ada', null), p('bo', null)] })
		];
		expect(standings(plays, DEFAULT_PLAY_RULES, new Set(['ada', 'bo']))).toEqual([
			{ userId: 'bo', points: 9, wins: 3, plays: 5 },
			{ userId: 'ada', points: 6, wins: 2, plays: 5 }
		]);
		// The co-op point doesn't follow the podium points.
		expect(standings(plays.slice(3), scored([10, 5]), new Set(['ada']))).toEqual([{ userId: 'ada', points: 1, wins: 1, plays: 2 }]);
		// A group's own co-op rule (D71): 2 points, not a win; or nothing at all.
		const coop = plays.slice(3);
		expect(standings(coop, { ...DEFAULT_PLAY_RULES, coopWinPoints: 2, coopWinsCount: false }, new Set(['ada']))).toEqual([{ userId: 'ada', points: 2, wins: 0, plays: 2 }]);
		expect(standings(coop, { ...DEFAULT_PLAY_RULES, coopWinPoints: 0, coopWinsCount: false }, new Set(['ada']))).toEqual([{ userId: 'ada', points: 0, wins: 0, plays: 2 }]);
	});

	it('multiplies a play’s points by its game’s level only when the group says so, a game with none by 1 (D89)', () => {
		const on = { ...DEFAULT_PLAY_RULES, byComplexity: true };
		const podium = { players: [p('ada', 1), p('bo', 2), p('cy', 3)] };
		expect(seatPoints({ ...podium, coop: null, level: 4 }, DEFAULT_PLAY_RULES)).toEqual([3, 2, 0]);
		expect(seatPoints({ ...podium, coop: null, level: 4 }, on)).toEqual([12, 8, 0]);
		expect(seatPoints({ ...podium, coop: null, level: null }, on)).toEqual([3, 2, 0]);
		expect(seatPoints({ ...podium, coop: null }, on)).toEqual([3, 2, 0]);
		expect(seatPoints({ coop: 'won', players: [p('ada', null), p('bo', null)], level: 2 }, on)).toEqual([2, 2]);
		expect(seatPoints({ coop: 'lost', players: [p('ada', null)], level: 5 }, on)).toEqual([0]);
		// Wins and plays don't change.
		const plays = [play({ level: 3, players: [p('ada', 1), p('bo', 2), p('cy', 3)] })];
		expect(standings(plays, on, new Set(['ada', 'bo']))).toEqual([
			{ userId: 'ada', points: 9, wins: 1, plays: 1 },
			{ userId: 'bo', points: 6, wins: 0, plays: 1 }
		]);
		// The export's points are the leaderboard's.
		const csv = playsCsv(plays, on, (id) => id);
		expect(csv.slice(1).trim().split('\r\n')[1]).toBe('2026-11-07,,,Alpha,typed in,,p,ada,member,1,,yes,,9,');
	});

	it('reads a weight’s level the same in code and in SQL, the weight rounded to the nearest whole number (D89)', async () => {
		const db = createTestDb();
		const weights = [null, 1, 1.25, 1.49, 1.5, 2.31, 2.49, 2.5, 3.49, 3.5, 3.6, 4.49, 4.5, 5];
		expect(weights.map(complexityLevel)).toEqual([null, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 4, 5, 5]);
		for (const w of weights) {
			const row = await one<{ level: number }>(db, `SELECT ${LEVEL_OR_ONE('?1')} AS level`, w);
			expect(row!.level, String(w)).toBe(complexityLevel(w) ?? 1);
			if (w != null) expect(complexityLevel(w)).toBe(Math.round(w));
		}
	});

	it('exports one CSV row per player, defusing formulas in typed text and quoting', () => {
		const csv = playsCsv(
			[
				play({ id: 'p1', gameName: 'Alpha, the "Game"', players: [p('ada', 1, null, 40), p(null, 2, '=cmd()', 30)] }),
				play({ id: 'p2', gameName: '=Typed', coop: 'lost', players: [p('gone', null)] }),
				play({ id: 'p3', coop: 'won', players: [p('ada', null), p(null, null, 'Sam')] })
			],
			DEFAULT_PLAY_RULES,
			(id) => (id === 'ada' ? 'Ada' : null)
		);
		expect(csv.startsWith('﻿date,game_night,night_id,game,game_data_from,bgg_id,play_id,player,player_type,place,score,won,coop_result,points,team\r\n')).toBe(true);
		const lines = csv.slice(1).trim().split('\r\n');
		expect(lines[1]).toBe('2026-11-07,,,"Alpha, the ""Game""",typed in,,p1,Ada,member,1,40,yes,,3,');
		expect(lines[2]).toBe(`2026-11-07,,,"Alpha, the ""Game""",typed in,,p1,'=cmd(),guest,2,30,no,,0,`);
		expect(lines[3]).toBe("2026-11-07,,,'=Typed,typed in,,p2,a former member,former member,,,no,lost,0,");
		expect(lines[4]).toBe('2026-11-07,,,Alpha,typed in,,p3,Ada,member,,,yes,won,1,');
		expect(lines[5]).toBe('2026-11-07,,,Alpha,typed in,,p3,Sam,guest,,,yes,won,1,');
		// A group that doesn't count co-op wins still exports a co-op win as won (D71).
		const notCounted = playsCsv([play({ id: 'p4', coop: 'won', players: [p('ada', null)] })], { ...DEFAULT_PLAY_RULES, coopWinsCount: false, coopWinPoints: 0 }, () => 'Ada');
		expect(notCounted.slice(1).trim().split('\r\n')[1]).toBe('2026-11-07,,,Alpha,typed in,,p4,Ada,member,,,yes,won,0,');
		// A team play (D87): each row ends with the player's team.
		const teams = playsCsv([play({ id: 't', players: [{ ...p('ada', 1), team: 2 }, { ...p('bo', 2), team: 1 }] })], DEFAULT_PLAY_RULES, (id) => id);
		expect(teams.slice(1).trim().split('\r\n').slice(1)).toEqual(['2026-11-07,,,Alpha,typed in,,t,ada,member,1,,yes,,3,2', '2026-11-07,,,Alpha,typed in,,t,bo,member,2,,no,,0,1']);
		expect(csvField(-5)).toBe('-5');
		expect(csvField('-5')).toBe("'-5");
	});

	it('names BoardGameGeek only on rows with BGG data, and keeps BGG titles as BGG gives them', () => {
		const csv = playsCsv(
			[
				play({ id: 'b', gameName: '-ism', bggId: 13, gameSource: 'bgg', players: [p('ada', 1)] }),
				play({ id: 'w', gameName: 'Wiki', bggId: 13, gameSource: 'wikidata', players: [p('ada', 1)] })
			],
			DEFAULT_PLAY_RULES,
			() => 'Ada'
		);
		const lines = csv.slice(1).trim().split('\r\n');
		expect(lines[1].startsWith('2026-11-07,,,-ism,BoardGameGeek,13,b,')).toBe(true);
		expect(lines[2].startsWith('2026-11-07,,,Wiki,Wikidata,13,w,')).toBe(true);
		expect(playsCsv([play({ players: [p('ada', 1)] })], DEFAULT_PLAY_RULES, () => 'Ada')).not.toContain('BoardGameGeek');
	});
});

describe('the log form', () => {
	const form = (entries: Array<[string, string]>) => {
		const f = new FormData();
		for (const [k, v] of entries) f.append(k, v);
		return f;
	};
	const players = (...keys: string[]) => keys.map((k): [string, string] => ['player', k]);

	it('turns scores into places', () => {
		const r = parsePlayForm(
			form([['playedOn', '2026-11-07'], ['result', 'scores'], ...players('m:ada', 'g:Sam'), ['score:m:ada', '12'], ['score:g:Sam', '20']]),
			'2026-11-08'
		);
		expect(r).toEqual({
			ok: true,
			value: {
				playedOn: '2026-11-07',
				coop: null,
				lowestWins: false,
				nightId: null,
				players: [
					{ userId: 'ada', guestName: null, score: 12, place: 2 },
					{ userId: null, guestName: 'Sam', score: 20, place: 1 }
				]
			}
		});
	});
	it('takes just a winner, and co-op results without places', () => {
		const winner = parsePlayForm(form([['playedOn', '2026-11-07'], ['result', 'places'], ...players('m:ada', 'm:bo', 'm:cy'), ['place:m:bo', '1']]), '2026-11-08');
		expect(winner.ok && winner.value.players.map((p) => p.place)).toEqual([2, 1, 2]);
		const coop = parsePlayForm(form([['playedOn', '2026-11-07'], ['result', 'won'], ...players('m:ada', 'm:bo'), ['place:m:ada', '1'], ['place:m:bo', '2']]), '2026-11-08');
		expect(coop.ok && coop.value).toMatchObject({ coop: 'won', players: [{ place: null }, { place: null }] });
	});
	it('reads each player’s place by name, so a missing field can’t shift the others', () => {
		// Ada's select had no matching option and sent nothing; Bo and Cy keep their own places.
		const r = parsePlayForm(form([['playedOn', '2026-11-07'], ['result', 'places'], ...players('m:ada', 'm:bo', 'm:cy'), ['place:m:bo', '1'], ['place:m:cy', '2']]), '2026-11-08');
		expect(r.ok && r.value.players.map((p) => [p.userId, p.place])).toEqual([
			['ada', 3],
			['bo', 1],
			['cy', 2]
		]);
	});
	it('reads teams, numbers them from 1 and gives every player their team’s place (D87)', () => {
		const r = parsePlayForm(
			form([
				['playedOn', '2026-11-07'],
				['result', 'teams'],
				...players('m:ada', 'm:bo', 'm:cy', 'g:Sam', 'm:dee'),
				['team:m:ada', '3'],
				['team:m:bo', '5'],
				['team:m:cy', '3'],
				['team:g:Sam', '7'],
				['team:m:dee', '5'],
				['teamPlace:5', '1'],
				['teamPlace:3', '2'],
				// Left over from another result: ignored.
				['score:m:ada', '10'],
				['place:m:ada', '1']
			]),
			'2026-11-08'
		);
		expect(r.ok && r.value).toMatchObject({ coop: null, lowestWins: false });
		expect(r.ok && r.value.players.map((p) => [p.userId ?? p.guestName, p.team, p.place, p.score])).toEqual([
			['ada', 1, 2, null],
			['bo', 2, 1, null],
			['cy', 1, 2, null],
			['Sam', 3, 3, null],
			['dee', 2, 1, null]
		]);
	});
	it('takes just the winning team, and refuses one team, a player without a team and no winner', () => {
		const base = (extra: Array<[string, string]>) => parsePlayForm(form([['playedOn', '2026-11-07'], ['result', 'teams'], ...players('m:ada', 'm:bo', 'm:cy'), ...extra]), '2026-11-08');
		const winner = base([['team:m:ada', '1'], ['team:m:bo', '2'], ['team:m:cy', '2'], ['teamPlace:2', '1']]);
		expect(winner.ok && winner.value.players.map((p) => p.place)).toEqual([2, 1, 1]);
		// Three teams of one, two tied for first: the third shares last.
		const tied = base([['team:m:ada', '1'], ['team:m:bo', '2'], ['team:m:cy', '3'], ['teamPlace:1', '1'], ['teamPlace:2', '1']]);
		expect(tied.ok && tied.value.players.map((p) => p.place)).toEqual([1, 1, 2]);
		expect(base([['team:m:ada', '1'], ['team:m:bo', '1'], ['team:m:cy', '1'], ['teamPlace:1', '1']]).ok).toBe(false); // one team
		expect(base([['team:m:ada', '1'], ['team:m:bo', '2'], ['teamPlace:1', '1']]).ok).toBe(false); // Cy has none
		expect(base([['team:m:ada', '1'], ['team:m:bo', '2'], ['team:m:cy', '2']]).ok).toBe(false); // no winner
		expect(base([['team:m:ada', 'x'], ['team:m:bo', '2'], ['team:m:cy', '2'], ['teamPlace:2', '1']]).ok).toBe(false);
		expect(base([['team:m:ada', '1'], ['team:m:bo', '2'], ['team:m:cy', '2'], ['teamPlace:2', '0']]).ok).toBe(false);
	});
	it('refuses bad dates, missing results, duplicates and junk scores', () => {
		const base = (extra: Array<[string, string]>, date = '2026-11-07') => parsePlayForm(form([['playedOn', date], ...extra]), '2026-11-08');
		expect(base([['result', 'places'], ...players('m:ada'), ['place:m:ada', '1']], '2026-11-09').ok).toBe(false); // the future
		expect(base([['result', 'places'], ...players('m:ada'), ['place:m:ada', '1']], '2026-02-30').ok).toBe(false);
		expect(base([['result', 'places'], ...players('m:ada', 'm:bo')]).ok).toBe(false); // no winner
		expect(base([['result', 'scores'], ...players('m:ada', 'm:bo')]).ok).toBe(false); // no scores
		expect(base([['result', 'won'], ...players('g:Sam', 'g:sam')]).ok).toBe(false);
		expect(base([['result', 'scores'], ...players('m:ada'), ['score:m:ada', '1e3']]).ok).toBe(false);
		expect(base([['result', 'draw'], ...players('m:ada')]).ok).toBe(false);
		expect(base([['result', 'won']]).ok).toBe(false); // nobody played
	});
});

describe('saving plays', () => {
	let db: ReturnType<typeof createTestDb>;
	const ada: Actor = { id: 'ada', role: 'member' };
	const bo: Actor = { id: 'bo', role: 'member' };
	const cy: Actor = { id: 'cy', role: 'admin' };
	const input = (players: PlayPlayer[] = [{ userId: 'ada', guestName: null, place: 1, score: null }, { userId: null, guestName: 'Sam', place: 2, score: null }]) => ({
		playedOn: '2026-11-07',
		coop: null,
		lowestWins: false,
		players
	});
	const version = async () => (await one<{ v: number }>(db, `SELECT catalog_version AS v FROM groups WHERE id = 'g1'`))?.v ?? 0;

	beforeEach(async () => {
		db = createTestDb();
		await run(db, `INSERT INTO users (id, name, created_at) VALUES ('ada', 'Ada', 0), ('bo', 'Bo', 0), ('cy', 'Cy', 0), ('out', 'Out', 0)`);
		await run(db, `INSERT INTO groups (id, name, code, created_at) VALUES ('g1', 'G', 'AAAAA', 0), ('g2', 'H', 'BBBBB', 0)`);
		await run(
			db,
			`INSERT INTO memberships (group_id, user_id, role, joined_at, last_seen_at) VALUES ('g1', 'ada', 'owner', 0, 0), ('g1', 'bo', 'member', 1, 0), ('g1', 'cy', 'admin', 2, 0), ('g2', 'out', 'owner', 0, 0)`
		);
		await run(db, `INSERT INTO games (id, name, search_text, is_manual, created_by) VALUES (1, 'Alpha', 'alpha', 1, 'ada'), (2, 'Beta', 'beta', 1, 'out')`);
		await run(db, `INSERT INTO copies (user_id, game_id, added_at) VALUES ('ada', 1, 0), ('out', 2, 0)`);
	});

	it('logs a play of a shelf game and shows it as last played in the marks, leaving the catalog (D90)', async () => {
		const marksVersion = async () => (await one<{ v: number }>(db, `SELECT marks_version AS v FROM groups WHERE id = 'g1'`))!.v;
		const lastPlayed = async () => (JSON.parse(await marksJson(db, 'g1', await marksVersion())) as CatalogMarks).played[1];
		const before = { catalog: await version(), marks: await marksVersion() };
		const saved = await savePlay(db, 'g1', ada, 1, input(), undefined, 5);
		expect(saved.ok).toBe(true);
		expect(await version()).toBe(before.catalog);
		expect(await marksVersion()).toBeGreaterThan(before.marks);
		const plays = await loadPlays(db, 'g1');
		expect(plays).toHaveLength(1);
		expect(plays[0]).toMatchObject({ gameName: 'Alpha', loggedBy: 'ada', players: [{ userId: 'ada', place: 1 }, { guestName: 'Sam', place: 2 }] });
		expect(await lastPlayed()).toBe('2026-11-07');
		// Fixing the places keeps the game and the date, so the marks stay too; a new date moves them.
		if (!saved.ok) return;
		const logged = await marksVersion();
		const swapped = [{ userId: 'ada', guestName: null, place: 2, score: null }, { userId: null, guestName: 'Sam', place: 1, score: null }];
		expect((await savePlay(db, 'g1', ada, 1, input(swapped), saved.value, 6)).ok).toBe(true);
		expect(await marksVersion()).toBe(logged);
		expect((await savePlay(db, 'g1', ada, 1, { ...input(swapped), playedOn: '2026-11-06' }, saved.value, 7)).ok).toBe(true);
		expect(await lastPlayed()).toBe('2026-11-06');
		expect((await deletePlay(db, 'g1', ada, saved.value)).ok).toBe(true);
		expect(await lastPlayed()).toBeUndefined();
		expect(await version()).toBe(before.catalog);
	});

	it('reads who finished where the same as the full read, in the same order, for a person or a period (D70)', async () => {
		const day = (playedOn: string, players: Parameters<typeof input>[0]) => ({ ...input(players), playedOn });
		await savePlay(db, 'g1', ada, 1, day('2026-01-03', [{ userId: 'ada', guestName: null, place: 2, score: null }, { userId: 'bo', guestName: null, place: 1, score: null }]));
		await savePlay(db, 'g1', ada, 1, day('2026-03-01', [{ userId: 'bo', guestName: null, place: 1, score: null }, { userId: null, guestName: 'Sam', place: 2, score: null }]));
		await savePlay(db, 'g1', ada, 1, day('2026-03-01', [{ userId: 'ada', guestName: null, place: 1, score: null }, { userId: 'cy', guestName: null, place: 1, score: null }]));
		await savePlay(db, 'g1', ada, 1, { ...day('2025-12-31', []), coop: 'won', players: [{ userId: 'ada', guestName: null, place: null, score: null }] });
		const outcome = (p: { id: string; playedOn: string; coop: unknown; players: Array<{ userId: string | null; guestName: string | null; place: number | null }> }) => ({
			id: p.id,
			playedOn: p.playedOn,
			coop: p.coop,
			players: p.players.map(({ userId, guestName, place }) => ({ userId, guestName, place }))
		});
		for (const q of [{}, { withUser: 'ada' }, { withUser: 'bo' }, { since: '2026-01-01' }, { since: '2026-01-01', withUser: 'ada' }]) {
			const r = await readAll(db, { full: playsRead(db, 'g1', q), lean: playOutcomesRead(db, 'g1', q) });
			expect(r.lean.map(outcome)).toEqual(r.full.map(outcome));
		}
		// The full read for two people at once: the plays with both in them.
		const both = await readAll(db, { p: playsRead(db, 'g1', { withUser: 'ada', alsoWith: 'bo' }) });
		expect(both.p.map((p) => p.playedOn)).toEqual(['2026-01-03']);
	});

	it('keeps a team play’s teams and scores each player their team’s place (D87)', async () => {
		const seat = (userId: string | null, team: number, place: number) => ({ userId, guestName: userId ? null : 'Sam', place, score: null, team });
		await savePlay(db, 'g1', ada, 1, input([seat('ada', 1, 1), seat('bo', 2, 2), seat(null, 2, 2), seat('cy', 3, 3)]), undefined, 2);
		await savePlay(db, 'g1', ada, 1, input(), undefined, 1);
		const [teamPlay, plain] = await loadPlays(db, 'g1');
		expect(teamPlay.players.map((p) => p.team)).toEqual([1, 2, 2, 3]);
		expect(plain.players.some((p) => 'team' in p)).toBe(false);
		const outcomes = (await readAll(db, { o: playOutcomesRead(db, 'g1') })).o;
		expect(outcomes[0].players.map((p) => p.team)).toEqual([1, 2, 2, 3]);
		expect(outcomes[1].players.some((p) => 'team' in p)).toBe(false);
		// Three teams: 1st, 2nd and last, as places would be (3, 2, 0 points).
		const rows = (await readAll(db, { s: standingsRead(db, 'g1') })).s;
		expect(standingsFromCounts(rows, DEFAULT_PLAY_RULES)).toEqual([
			{ userId: 'ada', points: 6, wins: 2, plays: 2 },
			{ userId: 'bo', points: 2, wins: 0, plays: 1 },
			{ userId: 'cy', points: 0, wins: 0, plays: 1 }
		]);
	});

	it('refuses games off the shelf and players from outside the group', async () => {
		expect((await savePlay(db, 'g1', ada, 2, input())).ok).toBe(false);
		expect((await savePlay(db, 'g1', ada, 1, input([{ userId: 'out', guestName: null, place: 1, score: null }]))).ok).toBe(false);
		expect(await loadPlays(db, 'g1')).toEqual([]);
	});

	it('lets the logger, a player and a co-admin change a play, and nobody else', async () => {
		const saved = await savePlay(db, 'g1', ada, 1, input());
		const id = saved.ok ? saved.value : '';
		expect((await savePlay(db, 'g1', bo, 1, input(), id)).ok).toBe(false);
		expect((await deletePlay(db, 'g1', bo, id)).ok).toBe(false);
		const edited = await savePlay(db, 'g1', cy, 1, { ...input(), coop: 'won', players: [{ userId: 'bo', guestName: null, place: null, score: null }] }, id);
		expect(edited.ok).toBe(true);
		expect((await loadPlays(db, 'g1'))[0]).toMatchObject({ coop: 'won', players: [{ userId: 'bo' }] });
		expect((await savePlay(db, 'g2', ada, 1, input(), id)).ok).toBe(false); // another group can't reach it
		expect((await deletePlay(db, 'g1', bo, id)).ok).toBe(true); // bo is in it now
		expect(await loadPlays(db, 'g1')).toEqual([]);
	});

	it('keeps players who left the group when a play is edited, but adds no outsiders', async () => {
		const both = input([
			{ userId: 'ada', guestName: null, place: 1, score: null },
			{ userId: 'bo', guestName: null, place: 2, score: null }
		]);
		const saved = await savePlay(db, 'g1', ada, 1, both);
		const id = saved.ok ? saved.value : '';
		await run(db, `DELETE FROM memberships WHERE group_id = 'g1' AND user_id = 'bo'`);
		expect((await savePlay(db, 'g1', ada, 1, { ...both, playedOn: '2026-11-06' }, id)).ok).toBe(true);
		expect((await loadPlays(db, 'g1'))[0].players.map((p) => p.userId)).toEqual(['ada', 'bo']);
		expect((await savePlay(db, 'g1', ada, 1, input([{ userId: 'out', guestName: null, place: 1, score: null }]), id)).ok).toBe(false);
	});

	it('lets a play be edited after its game left the shelf, but not logged anew', async () => {
		const saved = await savePlay(db, 'g1', ada, 1, input());
		const id = saved.ok ? saved.value : '';
		await run(db, `DELETE FROM copies WHERE game_id = 1`);
		expect((await savePlay(db, 'g1', ada, 1, { ...input(), playedOn: '2026-11-01' }, id)).ok).toBe(true);
		expect((await savePlay(db, 'g1', ada, 1, input())).ok).toBe(false);
	});

	it('removes a play nobody is left in when its only player deletes their account', async () => {
		await savePlay(db, 'g1', ada, 1, input([{ userId: 'ada', guestName: null, place: 1, score: null }]));
		await savePlay(db, 'g1', bo, 1, input([{ userId: 'bo', guestName: null, place: 1, score: null }]));
		await db.batch(deletePersonStatements(db, 'ada'));
		expect(await one(db, 'SELECT COUNT(*) AS n FROM plays')).toEqual({ n: 1 });
		// Alpha, typed in by Ada, is still named by Bo's play, so it stays.
		expect(await one(db, 'SELECT id FROM games WHERE id = 1')).not.toBeNull();
		await db.batch(deletePersonStatements(db, 'bo'));
		expect(await one(db, 'SELECT COUNT(*) AS n FROM plays')).toEqual({ n: 0 });
	});

	it('filters by game, date and player, newest first', async () => {
		await savePlay(db, 'g1', ada, 1, { ...input(), playedOn: '2026-01-02' });
		await savePlay(db, 'g1', ada, 1, { ...input([{ userId: 'bo', guestName: null, place: 1, score: null }]), playedOn: '2026-03-04' });
		expect((await loadPlays(db, 'g1')).map((p) => p.playedOn)).toEqual(['2026-03-04', '2026-01-02']);
		expect((await loadPlays(db, 'g1', { since: '2026-02-01' })).map((p) => p.playedOn)).toEqual(['2026-03-04']);
		expect((await loadPlays(db, 'g1', { withUser: 'ada' })).map((p) => p.playedOn)).toEqual(['2026-01-02']);
		expect(await loadPlays(db, 'g1', { limit: 1 })).toHaveLength(1);
		expect(await loadPlays(db, 'g1', { gameId: 2 })).toEqual([]);
	});

	it('keeps podium points per group, set by co-admins, with the instance’s for groups that set none', async () => {
		expect((await playRules(db, 'g1', [3, 2, 1])).points).toEqual([3, 2, 1]);
		expect((await playRules(db, 'g1', [10, 5])).points).toEqual([10, 5]);
		expect((await setPodiumPoints(db, 'g1', bo, '5,3,1')).ok).toBe(false);
		expect((await setPodiumPoints(db, 'g1', cy, 'lots')).ok).toBe(false);
		expect((await setPodiumPoints(db, 'g1', cy, '5 3 1')).ok).toBe(true);
		expect((await playRules(db, 'g1', [10, 5])).points).toEqual([5, 3, 1]);
	});

	it('keeps the co-op rule per group, set by co-admins (D71)', async () => {
		expect(await playRules(db, 'g1', [3, 2, 1])).toEqual({ points: [3, 2, 1], coopWinPoints: 1, coopWinsCount: true, byComplexity: false });
		expect((await setCoopRules(db, 'g1', bo, { points: '2', counts: null })).ok).toBe(false);
		for (const bad of ['', '-1', '101', '1.5', 'two', null]) expect((await setCoopRules(db, 'g1', cy, { points: bad, counts: 'on' })).ok).toBe(false);
		expect((await setCoopRules(db, 'g1', cy, { points: ' 2 ', counts: null })).ok).toBe(true);
		expect(await playRules(db, 'g1', [3, 2, 1])).toMatchObject({ coopWinPoints: 2, coopWinsCount: false });
		expect((await setCoopRules(db, 'g1', cy, { points: '0', counts: 'on' })).ok).toBe(true);
		expect(await playRules(db, 'g1', [3, 2, 1])).toMatchObject({ coopWinPoints: 0, coopWinsCount: true });
	});

	it('keeps whether points follow complexity per group, set by co-admins, off to start (D89)', async () => {
		expect((await playRules(db, 'g1', [3, 2, 1])).byComplexity).toBe(false);
		expect((await setPointsByComplexity(db, 'g1', bo, 'on')).ok).toBe(false);
		expect((await playRules(db, 'g1', [3, 2, 1])).byComplexity).toBe(false);
		expect((await setPointsByComplexity(db, 'g1', cy, 'on')).ok).toBe(true);
		expect((await playRules(db, 'g1', [3, 2, 1])).byComplexity).toBe(true);
		expect((await setPointsByComplexity(db, 'g1', cy, null)).ok).toBe(true);
		expect((await playRules(db, 'g1', [3, 2, 1])).byComplexity).toBe(false);
	});

	it('gives each play its game’s complexity level (D89)', async () => {
		await savePlay(db, 'g1', ada, 1, input([{ userId: 'ada', guestName: null, place: 1, score: null }, { userId: 'bo', guestName: null, place: 2, score: null }]));
		expect((await loadPlays(db, 'g1'))[0].level).toBeNull();
		await run(db, 'UPDATE games SET weight = 3.6 WHERE id = 1');
		expect((await loadPlays(db, 'g1'))[0].level).toBe(4);
	});

	it('clears plays with their group, and a deleted person’s results from the rest', async () => {
		await savePlay(db, 'g1', ada, 1, input([{ userId: 'ada', guestName: null, place: 1, score: null }, { userId: 'bo', guestName: null, place: 2, score: null }]));
		await db.batch(deletePersonStatements(db, 'ada'));
		const left = await loadPlays(db, 'g1');
		expect(left[0]).toMatchObject({ loggedBy: null, players: [{ userId: 'bo' }] });
		// Ada typed Alpha in; it stays because a play still names it.
		expect(await one(db, 'SELECT id FROM games WHERE id = 1')).not.toBeNull();
		await db.batch(deleteGroupStatements(db, 'g1'));
		expect(await one(db, 'SELECT COUNT(*) AS n FROM play_players')).toEqual({ n: 0 });
		expect(await one(db, 'SELECT COUNT(*) AS n FROM plays')).toEqual({ n: 0 });
	});
});

describe('where a played game’s details came from', () => {
	it('counts as BGG only with a BGG id, like the footer’s credit', async () => {
		const db = createTestDb();
		await run(db, `INSERT INTO users (id, name, created_at) VALUES ('ada', 'Ada', 0)`);
		await run(db, `INSERT INTO groups (id, name, code, created_at) VALUES ('g1', 'G', 'AAAAA', 0)`);
		await run(db, `INSERT INTO memberships (group_id, user_id, role, joined_at, last_seen_at) VALUES ('g1', 'ada', 'owner', 0, 0)`);
		// An invented demo game keeps the column default 'bgg' but has no BGG id.
		await run(db, `INSERT INTO games (id, bgg_id, name, search_text, source) VALUES (1, NULL, 'Invented', 'invented', 'bgg'), (2, 13, 'Real', 'real', 'bgg'), (3, NULL, 'Wiki', 'wiki', 'wikidata')`);
		await run(db, `INSERT INTO copies (user_id, game_id, added_at) VALUES ('ada', 1, 0), ('ada', 2, 0), ('ada', 3, 0)`);
		const actor: Actor = { id: 'ada', role: 'owner' };
		for (const id of [1, 2, 3]) await savePlay(db, 'g1', actor, id, { playedOn: '2026-11-07', coop: 'won', lowestWins: false, players: [{ userId: 'ada', guestName: null, place: null, score: null }] });
		const sources = Object.fromEntries((await loadPlays(db, 'g1')).map((p) => [p.gameName, p.gameSource]));
		expect(sources).toEqual({ Invented: 'manual', Real: 'bgg', Wiki: 'wikidata' });
	});
});

describe('the leaderboard counted in SQL (D70)', () => {
	let db: ReturnType<typeof createTestDb>;
	// Ada, Bo, Cy and Dee are members; Eve left the group, so she's off the board though her seats stay.
	beforeEach(async () => {
		db = createTestDb();
		await run(db, `INSERT INTO users (id, name, created_at) VALUES ('ada', 'Ada', 0), ('bo', 'Bo', 0), ('cy', 'Cy', 0), ('dee', 'Dee', 0), ('eve', 'Eve', 0)`);
		await run(db, `INSERT INTO groups (id, name, code, created_at) VALUES ('g1', 'G', 'AAAAA', 0)`);
		await run(db, `INSERT INTO memberships (group_id, user_id, role, joined_at, last_seen_at) VALUES ('g1', 'ada', 'owner', 0, 0), ('g1', 'bo', 'member', 1, 0), ('g1', 'cy', 'member', 2, 0), ('g1', 'dee', 'member', 3, 0)`);
		await run(db, `INSERT INTO games (id, name, search_text) VALUES (1, 'Alpha', 'alpha')`);
		// [id, date, created_at, coop, seats as user or guest with a place]
		const plays: Array<[string, string, number, string | null, Array<[string | null, string | null, number | null]>]> = [
			['p1', '2025-12-20', 1, null, [['ada', null, 1], ['bo', null, 2], ['cy', null, 3]]],
			['p2', '2026-01-05', 2, null, [['bo', null, 1], ['ada', null, 1], ['cy', null, 3]]], // a tie for first
			['p3', '2026-02-01', 3, null, [['cy', null, 1], [null, 'Sam', 2]]], // a guest below: Cy wins
			['p4', '2026-02-10', 4, 'won', [['ada', null, null], ['dee', null, null]]], // a co-op win: a win and a point each
			['p5', '2026-03-01', 5, null, [['dee', null, 1], ['bo', null, null], ['ada', null, 2]]], // someone unplaced: no points, Dee still wins
			['p6', '2026-03-15', 6, null, [['eve', null, 1], ['dee', null, 2]]], // Eve left
			['p7', '2026-04-01', 7, null, [['bo', null, 1], ['cy', null, 2], ['dee', null, 3], ['ada', null, 4], [null, 'Lou', 5], [null, 'Max', 6], [null, 'Ned', 7]]], // more places than any scheme
			['p8', '2026-04-02', 8, null, [['cy', null, 1], ['dee', null, 1]]], // everyone tied for first: worst place, no points, no win
			['p9', '2026-04-03', 9, 'lost', [['bo', null, null], ['cy', null, null], [null, 'Sam', null]]] // a co-op loss: plays only
		];
		for (const [id, day, at, coop, seats] of plays) {
			await run(db, `INSERT INTO plays (id, group_id, game_id, played_on, coop, created_at) VALUES ('${id}', 'g1', 1, '${day}', ${coop ? `'${coop}'` : 'NULL'}, ${at})`);
			for (const [i, [user, guest, place]] of seats.entries())
				await run(db, `INSERT INTO play_players (play_id, seat, user_id, guest_name, place) VALUES ('${id}', ${i}, ${user ? `'${user}'` : 'NULL'}, ${guest ? `'${guest}'` : 'NULL'}, ${place ?? 'NULL'})`);
		}
	});

	it('gives the same table as the rules in plain code, for any rules and period', async () => {
		const members = new Set(['ada', 'bo', 'cy', 'dee']);
		const coopRules = [
			{ coopWinPoints: 1, coopWinsCount: true },
			{ coopWinPoints: 0, coopWinsCount: false },
			{ coopWinPoints: 7, coopWinsCount: false }
		];
		for (const points of [[3, 2, 1], [5, 1], [10, 6, 4, 2, 1], [0]]) {
			for (const coop of coopRules) {
				const rules = { points, ...coop, byComplexity: false };
				for (const since of [undefined, '2026-01-01', '2026-03-01']) {
					const r = await readAll(db, { counts: standingsRead(db, 'g1', since), plays: playOutcomesRead(db, 'g1', { since }) });
					expect(standingsFromCounts(r.counts, rules)).toEqual(standings(r.plays, rules, members));
				}
			}
		}
	});

	it('multiplies every point by the game’s level when the group’s points follow complexity, as the rules in plain code do (D89)', async () => {
		const members = new Set(['ada', 'bo', 'cy', 'dee']);
		// A game at each kind of level: none (1), rounded down (2.31 is 2), rounded up (3.6 is 4), a member's level (5).
		await run(db, `INSERT INTO games (id, name, search_text, weight) VALUES (2, 'Beta', 'beta', 2.31), (3, 'Gamma', 'gamma', 3.6), (4, 'Delta', 'delta', 5)`);
		await run(db, `UPDATE plays SET game_id = 2 WHERE id IN ('p1', 'p4')`);
		await run(db, `UPDATE plays SET game_id = 3 WHERE id IN ('p2', 'p7')`);
		await run(db, `UPDATE plays SET game_id = 4 WHERE id IN ('p3', 'p9')`);
		const weights = new Map((await all<{ id: string; weight: number | null }>(db, 'SELECT p.id, g.weight FROM plays p JOIN games g ON g.id = p.game_id')).map((r) => [r.id, r.weight]));
		const counted = async (since?: string) => {
			const r = await readAll(db, { counts: standingsRead(db, 'g1', since), plays: playOutcomesRead(db, 'g1', { since }) });
			return { counts: r.counts, plays: r.plays.map((play) => ({ ...play, level: complexityLevel(weights.get(play.id) ?? null) })) };
		};
		for (const byComplexity of [false, true]) {
			await run(db, `UPDATE groups SET points_by_complexity = ${byComplexity ? 1 : 0} WHERE id = 'g1'`);
			for (const points of [[3, 2, 1], [10, 6, 4, 2, 1]]) {
				for (const coop of [{ coopWinPoints: 1, coopWinsCount: true }, { coopWinPoints: 7, coopWinsCount: false }]) {
					const rules = { points, ...coop, byComplexity };
					for (const since of [undefined, '2026-03-01']) {
						const r = await counted(since);
						expect(standingsFromCounts(r.counts, rules)).toEqual(standings(r.plays, rules, members));
					}
				}
			}
		}
		// Ada with it on, all time: 1st in p1 (×2) and p2 (×4), a co-op win in p4 (×2), 2nd in p5 (unplaced
		// seat, nothing), 4th of 7 in p7 (nothing past 3rd). Wins and plays as before.
		const r = await counted();
		const rules = { ...DEFAULT_PLAY_RULES, byComplexity: true };
		expect(standingsFromCounts(r.counts, rules).find((s) => s.userId === 'ada')).toEqual({ userId: 'ada', points: 3 * 2 + 3 * 4 + 1 * 2, wins: 3, plays: 5 });
	});

	it('counts again when the setting changes, or a played game’s level does, in groups that have it on (D89)', async () => {
		await run(db, `INSERT INTO groups (id, name, code, created_at) VALUES ('g2', 'H', 'BBBBB', 0)`);
		await run(db, `INSERT INTO plays (id, group_id, game_id, played_on, created_at) VALUES ('q1', 'g2', 1, '2026-01-01', 1)`);
		const version = async (group: string) => (await one<{ v: number }>(db, 'SELECT standings_version AS v FROM groups WHERE id = ?1', group))!.v;
		const kept = async () => (await readAll(db, { c: cachedStandingsRead(db, 'g1', undefined, undefined, IN_2026) })).c;
		await standingsFor(db, await kept());
		expect(isKept(await kept())).toBe(true);

		// Turned on: counted again, now with levels; saving it unchanged leaves the kept counts alone.
		await setPointsByComplexity(db, 'g1', { id: 'ada', role: 'owner' }, 'on');
		expect(isKept(await kept())).toBe(false);
		await standingsFor(db, await kept());
		await setPointsByComplexity(db, 'g1', { id: 'ada', role: 'owner' }, 'on');
		expect(isKept(await kept())).toBe(true);

		const before = { g1: await version('g1'), g2: await version('g2') };
		// Within a level (unknown and 1.4 both count as 1; 1.6 and 2.4 are both 2): nothing moves.
		await run(db, 'UPDATE games SET weight = 1.4 WHERE id = 1');
		expect(await version('g1')).toBe(before.g1);
		await run(db, 'UPDATE games SET weight = 1.6 WHERE id = 1');
		const crossed = await version('g1');
		expect(crossed).toBe(before.g1 + 1);
		await run(db, 'UPDATE games SET weight = 2.4 WHERE id = 1');
		expect(await version('g1')).toBe(crossed);
		// Across a line, as BGG's refresh might: g1 counts again; g2 played it too but has the setting off.
		await run(db, 'UPDATE games SET weight = 2.5 WHERE id = 1');
		expect(await version('g1')).toBe(crossed + 1);
		expect(await version('g2')).toBe(before.g2);
		// A game nobody in g1 played moves nothing.
		await run(db, `INSERT INTO games (id, name, search_text, weight) VALUES (9, 'Unplayed', 'unplayed', 1)`);
		await run(db, 'UPDATE games SET weight = 5 WHERE id = 9');
		expect(await version('g1')).toBe(crossed + 1);
	});

	it('stops at a past year’s end, and says which years have plays (STATUS item 45)', async () => {
		const r = await readAll(db, {
			counts: standingsRead(db, 'g1', '2025-01-01', '2026-01-01'),
			plays: playOutcomesRead(db, 'g1', { since: '2025-01-01' }),
			years: playYearsRead(db, 'g1', 2026),
			later: playYearsRead(db, 'g1', 2028)
		});
		const in2025 = r.plays.filter((p) => p.playedOn < '2026-01-01');
		expect(in2025.map((p) => p.id)).toEqual(['p1']);
		expect(standingsFromCounts(r.counts, DEFAULT_PLAY_RULES)).toEqual(standings(in2025, DEFAULT_PLAY_RULES, new Set(['ada', 'bo', 'cy', 'dee'])));
		expect(r.years).toEqual({ first: '2025-12-20', lastYear: true });
		expect(r.later).toEqual({ first: '2025-12-20', lastYear: false });
	});

	it('keeps the counts until plays, seats or members change (D82)', async () => {
		const fresh = async () => (await readAll(db, { c: standingsRead(db, 'g1', '2026-01-01') })).c;
		const cached = async () => (await readAll(db, { c: cachedStandingsRead(db, 'g1', '2026-01-01', undefined, IN_2026) })).c;
		const stored = async () => (await one<{ n: number }>(db, 'SELECT COUNT(*) AS n FROM plays_cache'))!.n;
		// Nothing kept yet: counted, then kept.
		expect((await cached()).parts[0].value).toBeNull();
		expect(await standingsFor(db, await cached())).toEqual(await fresh());
		expect(await stored()).toBe(1);
		// Kept: read back as counted, without counting.
		expect((await cached()).parts[0].value).toEqual(await fresh());
		// Each change makes the next read count again, and the new count is what's kept.
		const changes = [
			`INSERT INTO plays (id, group_id, game_id, played_on, created_at) VALUES ('p10', 'g1', 1, '2026-05-01', 10)`,
			`INSERT INTO play_players (play_id, seat, user_id, place) VALUES ('p10', 0, 'ada', 1)`,
			`UPDATE play_players SET user_id = 'bo' WHERE play_id = 'p10'`, // a merge
			`UPDATE plays SET played_on = '2025-06-01' WHERE id = 'p10'`, // its night moved
			`DELETE FROM play_players WHERE play_id = 'p3' AND seat = 1`,
			`DELETE FROM play_players WHERE play_id = 'p9'`,
			`DELETE FROM plays WHERE id = 'p9'`,
			`DELETE FROM memberships WHERE group_id = 'g1' AND user_id = 'dee'`, // someone left
			`INSERT INTO memberships (group_id, user_id, role, joined_at, last_seen_at) VALUES ('g1', 'eve', 'member', 9, 0)` // and came back
		];
		for (const change of changes) {
			await run(db, change);
			const after = await cached();
			expect(after.parts[0].value, change).toBeNull();
			expect(await standingsFor(db, after)).toEqual(await fresh());
			expect((await cached()).parts[0].value).toEqual(await fresh());
		}
		// A period of its own, kept apart (all time is the years before and this one); and the group's deletion takes its rows.
		await standingsFor(db, (await readAll(db, { c: cachedStandingsRead(db, 'g1', undefined, undefined, IN_2026) })).c);
		expect(await stored()).toBe(2);
		await db.batch(deleteGroupStatements(db, 'g1'));
		expect(await stored()).toBe(0);
	});

	it('keeps a member’s play history for their profile the same way (D82)', async () => {
		const fresh = async () => (await readAll(db, { c: playOutcomesRead(db, 'g1', { withUser: 'dee' }) })).c;
		const cached = async () => (await readAll(db, { c: cachedOutcomesRead(db, 'g1', 'dee') })).c;
		expect((await cached()).value).toBeNull();
		expect(await outcomesFor(db, await cached())).toEqual(await fresh());
		expect((await cached()).value).toEqual(await fresh());
		await run(db, `UPDATE play_players SET place = 2 WHERE play_id = 'p8' AND user_id = 'dee'`);
		expect((await cached()).value).toBeNull();
		expect(await outcomesFor(db, await cached())).toEqual(await fresh());
		// Kept apart from the leaderboard's counts and from other members' histories.
		await standingsFor(db, (await readAll(db, { c: cachedStandingsRead(db, 'g1', undefined, undefined, IN_2026) })).c);
		expect((await readAll(db, { c: cachedOutcomesRead(db, 'g1', 'ada') })).c.value).toBeNull();
	});

	it('keeps the years before this one apart, so a play logged now leaves them counted (D90)', async () => {
		const now = Date.now();
		const y = new Date(now).getUTCFullYear();
		const byUser = (rows: readonly StandingCounts[]) => [...rows].sort((a, b) => a.userId.localeCompare(b.userId));
		const allTime = async () => (await readAll(db, { c: cachedStandingsRead(db, 'g1') })).c;
		const fresh = async () => byUser((await readAll(db, { c: standingsRead(db, 'g1') })).c);
		await run(db, `INSERT INTO plays (id, group_id, game_id, played_on, created_at) VALUES ('old', 'g1', 1, '${y - 1}-06-01', 20)`);
		await run(db, `INSERT INTO play_players (play_id, seat, user_id, place) VALUES ('old', 0, 'ada', 1), ('old', 1, 'bo', 2)`);
		const first = await allTime();
		expect(first.parts.map((p) => [p.since, p.before])).toEqual([['0000-01-01', yearStart(now)], [yearStart(now), '9999-12-31']]);
		expect(byUser(await standingsFor(db, first))).toEqual(await fresh());
		expect(isKept(await allTime())).toBe(true);
		// A play this year: only this year's part counts again. (On 31 December the database already
		// counts the closing year as past, so both do; the sum is right either way.)
		await run(db, `INSERT INTO plays (id, group_id, game_id, played_on, created_at) VALUES ('now', 'g1', 1, '${y}-01-02', 21)`);
		await run(db, `INSERT INTO play_players (play_id, seat, user_id, place) VALUES ('now', 0, 'bo', 1), ('now', 1, 'cy', 2)`);
		const afterNow = await allTime();
		if (new Date(now).toISOString().slice(5, 10) !== '12-31') expect(afterNow.parts.map((p) => p.value != null)).toEqual([true, false]);
		expect(byUser(await standingsFor(db, afterNow))).toEqual(await fresh());
		// A play before this year changing counts the past again.
		await run(db, `UPDATE play_players SET place = 1 WHERE play_id = 'old' AND user_id = 'bo'`);
		expect((await allTime()).parts[0].value).toBeNull();
		expect(byUser(await standingsFor(db, await allTime()))).toEqual(await fresh());
		// So does anyone joining or leaving, for both.
		await run(db, `DELETE FROM memberships WHERE group_id = 'g1' AND user_id = 'cy'`);
		expect(isKept(await allTime())).toBe(false);
		expect(byUser(await standingsFor(db, await allTime()))).toEqual(await fresh());
		// A past year alone is kept under the past's counter.
		const lastYear = (await readAll(db, { c: cachedStandingsRead(db, 'g1', `${y - 1}-01-01`, yearStart(now)) })).c;
		expect(lastYear.parts.map((p) => p.key)).toEqual([`past-standings ${y - 1}-01-01 ${yearStart(now)}`]);
	});

	it('adds two periods’ counts as one', () => {
		const a = { userId: 'ada', plays: 2, wins: 1, coopWins: 1, coopScored: 2, scored: [1, 1, 0, 0, 0], latest: '2025-01-01' };
		const b = { userId: 'ada', plays: 1, wins: 0, coopWins: 0, coopScored: 0, scored: [0, 1, 0, 0, 0], latest: '2026-02-01' };
		const c = { userId: 'bo', plays: 1, wins: 1, coopWins: 0, coopScored: 0, scored: [1, 0, 0, 0, 0], latest: '2026-03-01' };
		expect(addCounts([[a], [b, c]])).toEqual([{ userId: 'ada', plays: 3, wins: 1, coopWins: 1, coopScored: 2, scored: [1, 2, 0, 0, 0], latest: '2026-02-01' }, c]);
	});

	it('keeps each member’s history under their own counter: a play they’re not in leaves it (D90)', async () => {
		const kept = async (user: string) => (await readAll(db, { c: cachedOutcomesRead(db, 'g1', user) })).c;
		await outcomesFor(db, await kept('dee'));
		await outcomesFor(db, await kept('ada'));
		await run(db, `INSERT INTO plays (id, group_id, game_id, played_on, created_at) VALUES ('px', 'g1', 1, '2026-06-01', 30)`);
		await run(db, `INSERT INTO play_players (play_id, seat, user_id, place) VALUES ('px', 0, 'ada', 1), ('px', 1, 'bo', 2)`);
		expect((await kept('dee')).value).not.toBeNull();
		expect((await kept('ada')).value).toBeNull();
		// Joining, leaving and the points don't touch a history.
		await run(db, `INSERT INTO memberships (group_id, user_id, role, joined_at, last_seen_at) VALUES ('g1', 'eve', 'member', 9, 0)`);
		await setPointsByComplexity(db, 'g1', { id: 'ada', role: 'owner' }, 'on');
		expect((await kept('dee')).value).not.toBeNull();
		// A play's date moving reaches everyone in it.
		const deePlay = (await one<{ id: string }>(db, `SELECT play_id AS id FROM play_players WHERE user_id = 'dee' LIMIT 1`))!.id;
		await run(db, `UPDATE plays SET played_on = '2026-06-02' WHERE id = ?1`, deePlay);
		expect((await kept('dee')).value).toBeNull();
		expect(await outcomesFor(db, await kept('dee'))).toEqual((await readAll(db, { c: playOutcomesRead(db, 'g1', { withUser: 'dee' }) })).c);
		// Someone outside the group: counted, never kept; and leaving takes a member's kept history.
		expect((await kept('zed')).version).toBeNull();
		await outcomesFor(db, await kept('zed'));
		expect(await one(db, `SELECT 1 AS x FROM plays_cache WHERE key = 'outcomes zed'`)).toBeNull();
		await run(db, `DELETE FROM memberships WHERE group_id = 'g1' AND user_id = 'dee'`);
		expect(await one(db, `SELECT 1 AS x FROM plays_cache WHERE key = 'outcomes dee'`)).toBeNull();
	});

	it('forgets a group’s counts when one of its members deletes their account', async () => {
		await standingsFor(db, (await readAll(db, { c: cachedStandingsRead(db, 'g1', undefined, undefined, IN_2026) })).c);
		await db.batch(deletePersonStatements(db, 'bo'));
		expect(await one(db, 'SELECT 1 AS x FROM plays_cache')).toBeNull();
	});
});

describe('the play log a page at a time (D70)', () => {
	let db: ReturnType<typeof createTestDb>;
	// 30 nights, a few days apart, each with 6 to 10 plays on its date, and plays on days between them.
	beforeEach(async () => {
		db = createTestDb();
		await run(db, `INSERT INTO users (id, name, created_at) VALUES ('ada', 'Ada', 0)`);
		await run(db, `INSERT INTO groups (id, name, code, created_at) VALUES ('g1', 'G', 'AAAAA', 0)`);
		await run(db, `INSERT INTO memberships (group_id, user_id, role, joined_at, last_seen_at) VALUES ('g1', 'ada', 'owner', 0, 0)`);
		await run(db, `INSERT INTO games (id, name, search_text) VALUES (1, 'Alpha', 'alpha')`);
		const day = (n: number) => new Date(Date.UTC(2026, 0, 1) + n * 86_400_000).toISOString().slice(0, 10);
		let k = 0;
		for (let n = 0; n < 30; n++) {
			await run(db, `INSERT INTO game_nights (id, group_id, name, night_on, created_at) VALUES ('n${n}', 'g1', 'Night ${n}', '${day(n * 3)}', 0)`);
			for (let i = 0; i < 6 + (n % 5); i++) await run(db, `INSERT INTO plays (id, group_id, game_id, played_on, night_id, created_at) VALUES ('q${k++}', 'g1', 1, '${day(n * 3)}', 'n${n}', ${k})`);
			await run(db, `INSERT INTO plays (id, group_id, game_id, played_on, created_at) VALUES ('q${k++}', 'g1', 1, '${day(n * 3 + 1)}', ${k})`);
		}
		await run(db, `INSERT INTO play_players (play_id, seat, user_id, place) SELECT id, 0, 'ada', 1 FROM plays`);
	});

	it('shows each play and each night once, with every play of a night on the night’s page', async () => {
		const total = (await readAll(db, { n: playsPageRead(db, 'g1', { until: '2026-12-31', n: 100 }) })).n.plays;
		expect(total).toBe(270);
		const seenPlays: string[] = [];
		const seenNights: string[] = [];
		let before: string | undefined;
		for (let pages = 0; pages < 10; pages++) {
			const r = await readAll(db, {
				page: playsPageRead(db, 'g1', { before, until: '2026-12-31', n: 100 }),
				plays: playsRead(db, 'g1', { before, page: 100 }),
				...nightReads(db, 'g1', { to: '2026-12-31', games: false, page: { before, n: 100 } })
			});
			const nights = assembleNights(r.nights, r.people, r.games);
			for (const n of nights) {
				const onNight = r.plays.filter((p) => p.night?.id === n.id).length;
				const all = (await loadPlays(db, 'g1')).filter((p) => p.night?.id === n.id).length;
				expect(onNight).toBe(all);
			}
			seenPlays.push(...r.plays.map((p) => p.id));
			seenNights.push(...nights.map((n) => n.id));
			if (r.page.older) expect(r.plays.length).toBeGreaterThanOrEqual(100);
			if (!r.page.older) break;
			before = r.page.start;
		}
		expect(seenPlays.length).toBe(270);
		expect(new Set(seenPlays).size).toBe(270);
		expect(seenNights.length).toBe(30);
		expect(new Set(seenNights).size).toBe(30);
	});
});

