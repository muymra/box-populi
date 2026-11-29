import type { Handle, HandleServerError } from '@sveltejs/kit/hooks';
import { errorRef, errorStatus } from '#lib/error-ref.ts';
import { version } from '$app/env';
import { afterResponse, getConfig, getDb, pageCache } from '#lib/server/platform.ts';
import { demoCacheKey, demoCacheable, forCache, fromCache, storable } from '#lib/server/page-cache.ts';
import { resolveSession, SESSION_COOKIE } from '#lib/server/identity.ts';
import { clearAdminCookie, clearSessionCookie, setSessionCookie, THEME_COOKIE } from '#lib/server/cookies.ts';
import { AUTO_THEME, isDeviceTheme, isThemeId, resolveTheme } from '#lib/themes.ts';
import { groupThemeFor } from '#lib/server/group-admin.ts';
import { getAppearance } from '#lib/server/appearance.ts';
import { ADMIN_COOKIE, verifyAdminCookie } from '#lib/server/admin.ts';
import { linkPreview } from '#lib/server/preview-image.ts';
import { demoPreview, escapeHtml, previewHtml, previewMeta, signInPreview } from '#lib/link-preview.ts';

function configErrorPage(errors: string[]): Response {
	const items = errors.map((e) => `<li>${escapeHtml(e)}</li>`).join('');
	const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Setup needed</title>
<body style="font-family:system-ui,sans-serif;max-width:40rem;margin:3rem auto;padding:0 1rem;line-height:1.5">
<h1>This instance needs setting up</h1>
<p>Fix these settings, then deploy again. SELF_HOSTING.md explains each one.</p>
<ul>${items}</ul></body>`;
	return new Response(html, { status: 500, headers: { 'content-type': 'text/html; charset=utf-8' } });
}

export const handle: Handle = async ({ event, resolve }) => {
	const config = getConfig();
	if (!config.ok) return configErrorPage(config.errors);
	event.locals.config = config.config;

	// The demo's pages look the same to every signed-out visitor, so a data centre keeps each for a
	// few minutes and answers from it before any query runs (D88).
	const cache = demoCacheable(event.request.method, event.url.pathname, (name) => event.cookies.get(name)) ? pageCache() : null;
	const cacheKey = cache ? demoCacheKey(event.request.url, version) : '';
	if (cache) {
		const hit = await cache.match(cacheKey);
		if (hit) return fromCache(hit);
	}

	// Who is this device? (DECISIONS D25)
	const token = event.cookies.get(SESSION_COOKIE);
	const session = token ? await resolveSession(getDb(), token, Date.now(), config.config.sessionDays) : null;
	if (token && !session) clearSessionCookie(event.cookies, event.url);
	if (token && session?.extended) setSessionCookie(event.cookies, event.url, token, config.config.sessionDays);
	event.locals.user = session?.person ?? null;

	// The hoster, signed in with ADMIN_KEY. Grants nothing inside groups (TECH.md "Authorization").
	const adminCookie = event.cookies.get(ADMIN_COOKIE);
	const adminKey = config.config.adminKey;
	event.locals.isAdmin = adminCookie != null && adminKey != null && (await verifyAdminCookie(adminKey, adminCookie, Date.now(), config.config.adminSessionHours));
	if (adminCookie && !event.locals.isAdmin) clearAdminCookie(event.cookies, event.url);

	// The theme goes into the HTML before it's sent, so the page never flashes the default colours.
	// On a group's pages a device left on "Automatic" shows the group's theme (members only).
	const chosen = event.cookies.get(THEME_COOKIE);
	event.locals.deviceTheme = isDeviceTheme(chosen) ? chosen : AUTO_THEME;
	const groupId = event.url.pathname.match(/^\/g\/([^/]+)/)?.[1];
	// Only HTML carries the theme; a data request (client-side navigation) gets it from the group
	// layout's data, so it skips the query (D59).
	const groupTheme =
		groupId && !event.isDataRequest && !isThemeId(event.locals.deviceTheme)
			? await groupThemeFor(getDb(), groupId, event.locals.user?.id ?? null)
			: null;
	// The hoster's custom theme can replace THEME as the default (set on /admin).
	event.locals.appearance = await getAppearance(getDb());
	const instanceTheme = event.locals.appearance.colors && event.locals.appearance.customDefault ? 'custom' : config.config.theme;
	event.locals.instanceTheme = instanceTheme;
	event.locals.theme = resolveTheme(event.locals.deviceTheme, groupTheme, instanceTheme);
	const theme = event.locals.theme;
	// Link previews for pages a component can't give them (STATUS item 26, D72). The demo is the one
	// group a chat app's crawler can read, every page of it (/demo opens its shelf). Another group's
	// pages send a signed-out crawler to sign-in, except its shelf, which isn't rendered on the server
	// (D59) and answers with a bare shell, so that gets sign-in's card, the same for every group id.
	const card =
		groupId === 'demo'
			? demoPreview(config.config.instanceName)
			: groupId && event.route.id === '/g/[groupId]'
				? signInPreview(config.config.instanceName)
				: null;
	const previewTags =
		card && !event.isDataRequest
			? previewHtml(
					previewMeta({
						origin: event.url.origin,
						path: event.url.pathname,
						siteName: config.config.instanceName,
						...card,
						preview: linkPreview(config.config.instanceName, instanceTheme, event.locals.appearance)
					})
				)
			: '';
	const response = await resolve(event, {
		// The Latin face of the font too: otherwise found only once the stylesheet is in, so a first visit
		// drew its condensed titles in a fallback and moved them when it arrived (D90).
		preload: (file) => file.type === 'js' || file.type === 'css' || (file.type === 'font' && file.filename.endsWith('/archivo-latin-standard-normal.woff2')),
		transformPageChunk: ({ html }) => {
			const themed = html.replace('%bp.theme%', theme);
			return previewTags ? themed.replace('</head>', `${previewTags}</head>`) : themed;
		}
	});
	// Headers that close off framing and content sniffing without limiting scripts or styles (D65): no
	// other site may frame a page (clickjacking), forms post only here, and a response is only ever
	// the type it says. A full script policy would need checking against whatever a host's platform
	// injects, such as an analytics beacon.
	response.headers.set('x-content-type-options', 'nosniff');
	response.headers.set('x-frame-options', 'DENY');
	response.headers.set('content-security-policy', "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'");
	// SEARCH_ENGINES=block: an instance meant only for the people who have its links.
	if (config.config.searchEngines === 'block') response.headers.set('x-robots-tag', 'noindex, nofollow');
	if (cache && storable(response, event.isDataRequest)) {
		afterResponse(cache.put(cacheKey, forCache(response.clone())));
		response.headers.set('x-box-cache', 'miss');
	}
	return response;
};

/**
 * An unexpected error on the server gets a reference (STATUS item 50): the error page shows it, and the
 * log line carries it with the status, the request and the error itself, which is where the details
 * are. A hoster finds it in the platform's logs: `wrangler pages deployment tail` or the dashboard's
 * real-time logs on Cloudflare, `docker compose logs` on Docker. Errors the app raises on purpose
 * (`error(...)`) already say what's wrong, and a missing page is ordinary, so neither gets one.
 */
export const handleError: HandleServerError = ({ kind, error, event }) => {
	if (kind === 'app') return;
	const status = errorStatus(kind, error);
	if (status === 404) return;
	const ref = errorRef();
	console.error(`[box-populi error ${ref}] ${status} ${event.request.method} ${event.route.id ?? event.url.pathname} (${kind})`, error);
	return { message: status >= 500 ? 'The server had a problem with that request' : String((error as { message?: unknown })?.message ?? 'That request didn’t work'), ref };
};

