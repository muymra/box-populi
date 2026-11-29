import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cachedCatalog, fetchCatalog, withMarks } from './client.ts';
import { game } from './testing.ts';
import type { CatalogMarks, CatalogPayload } from './types.ts';

const catalog: CatalogPayload = { version: 3, members: [], games: [game({ id: 1 }), game({ id: 2 })] };
const marks: CatalogMarks = { played: { 1: '2026-11-20' }, favourites: { 2: ['ada'] } };

/** A server that answers the catalog and the marks with these bodies and tags, and counts what it parsed. */
function server(state: { catalogTag: string; marksTag: string; marks: CatalogMarks; status?: number }) {
	const parsed = { catalog: 0, marks: 0 };
	const fetchFn = (async (input: RequestInfo | URL) => {
		const url = String(input);
		const isMarks = url.endsWith('/marks');
		return {
			ok: (state.status ?? 200) < 400,
			status: state.status ?? 200,
			headers: new Headers({ etag: isMarks ? state.marksTag : state.catalogTag }),
			json: async () => {
				parsed[isMarks ? 'marks' : 'catalog']++;
				return isMarks ? state.marks : catalog;
			}
		} as Response;
	}) as typeof fetch;
	return { fetchFn, parsed };
}

describe('the catalog with its marks (D90)', () => {
	// The tab's cache is for browsers only.
	beforeEach(() => void ((globalThis as { window?: unknown }).window = {}));
	afterEach(() => void delete (globalThis as { window?: unknown }).window);

	it('adds when each game was last played and who loves it', () => {
		const games = withMarks(catalog, marks).games;
		expect(games.map((g) => [g.id, g.lastPlayed, g.favouredBy])).toEqual([
			[1, '2026-11-20', []],
			[2, null, ['ada']]
		]);
	});

	it('gives back the same object while neither changes, and parses only what did', async () => {
		const state = { catalogTag: 'W/"g.3"', marksTag: 'W/"g.m1"', marks };
		const { fetchFn, parsed } = server(state);
		const first = await fetchCatalog('g', fetchFn);
		expect(await fetchCatalog('g', fetchFn)).toBe(first);
		expect(parsed).toEqual({ catalog: 1, marks: 1 });
		// A heart: only the marks come again.
		state.marksTag = 'W/"g.m2"';
		state.marks = { ...marks, favourites: { 2: ['ada', 'bo'] } };
		const second = await fetchCatalog('g', fetchFn);
		expect(second).not.toBe(first);
		expect(second.games[1].favouredBy).toEqual(['ada', 'bo']);
		expect(parsed).toEqual({ catalog: 1, marks: 2 });
		expect(cachedCatalog('g')).toBe(second);
	});

	it('forgets the tab’s copy when the server says no', async () => {
		const state = { catalogTag: 'a', marksTag: 'b', marks };
		const { fetchFn } = server(state);
		await fetchCatalog('h', fetchFn);
		await expect(fetchCatalog('h', server({ ...state, status: 404 }).fetchFn)).rejects.toThrow();
		expect(cachedCatalog('h')).toBeNull();
	});
});
