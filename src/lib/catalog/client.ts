// Browser-side catalog loading. The endpoint sends `Cache-Control: no-cache` with an ETag, so the
// browser revalidates every time and gets a cheap 304 when nothing changed.
import type { CatalogMarks, CatalogPayload } from './types.ts';

type Kept = { catalog: CatalogPayload; catalogTag: string | null; marks: CatalogMarks; marksTag: string | null; payload: CatalogPayload };

// The last catalog loaded for each group, kept in memory for the life of the tab, so coming back to
// the shelf from a game draws it at once (and at the same length) while it revalidates. Browser
// only: on the server a module-level cache would be shared between requests.
const cache = new Map<string, Kept>();

export function cachedCatalog(groupId: string): CatalogPayload | null {
	return cache.get(groupId)?.payload ?? null;
}

/** The catalog's games with when each was last played and who loves it, from the group's marks. */
export function withMarks(catalog: CatalogPayload, marks: CatalogMarks): CatalogPayload {
	return { ...catalog, games: catalog.games.map((g) => ({ ...g, lastPlayed: marks.played[g.id] ?? null, favouredBy: marks.favourites[g.id] ?? [] })) };
}

/**
 * The group's catalog with its marks added (D90): two requests side by side, each with its own ETag, so
 * a play or a heart downloads only the marks again. When neither changed, the same object as last time
 * comes back, which tells a page nothing changed (D65).
 */
export async function fetchCatalog(groupId: string, fetchFn: typeof fetch = (input, init) => fetch(input, init)): Promise<CatalogPayload> {
	const base = `/api/g/${encodeURIComponent(groupId)}`;
	const [catalogResponse, marksResponse] = await Promise.all([fetchFn(`${base}/catalog`), fetchFn(`${base}/marks`)]);
	for (const response of [catalogResponse, marksResponse]) {
		if (response.ok) continue;
		// Signed out, removed from the group, or the group is gone: forget what this tab was shown.
		if (response.status === 401 || response.status === 403 || response.status === 404) cache.delete(groupId);
		throw new Error("Couldn't load the shelf.");
	}
	// The browser answers an unchanged response from its own cache as a 200 with the same ETag. Keeping
	// the copy already in memory skips parsing it again.
	const kept = cache.get(groupId);
	const catalogTag = catalogResponse.headers.get('etag');
	const marksTag = marksResponse.headers.get('etag');
	const catalog: CatalogPayload = kept && catalogTag != null && kept.catalogTag === catalogTag ? kept.catalog : await catalogResponse.json();
	const marks: CatalogMarks = kept && marksTag != null && kept.marksTag === marksTag ? kept.marks : await marksResponse.json();
	if (kept && catalog === kept.catalog && marks === kept.marks) return kept.payload;
	const payload = withMarks(catalog, marks);
	if (typeof window !== 'undefined') cache.set(groupId, { catalog, catalogTag, marks, marksTag, payload });
	return payload;
}

/** localStorage that never throws (private windows, blocked storage, previews). */
export const storage = {
	get(key: string): string | null {
		try {
			return localStorage.getItem(key);
		} catch {
			return null;
		}
	},
	set(key: string, value: string): void {
		try {
			localStorage.setItem(key, value);
		} catch {
			// Not having a remembered value is fine.
		}
	}
};
