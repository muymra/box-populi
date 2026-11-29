# Status

Last updated 2026-11-29. Everything under Done is built, and 714 tests pass. Two instances run on Cloudflare Pages: the public demo at `box-populi.pages.dev` (`INSTANCE_MODE=demo`) and Carlo's private instance for his own groups, whose address stays out of this public repo. Both run v0.13.0. **Migrations 0001 to 0028 are applied to production, so they're frozen: schema changes go in new migration files.**

**Next up:** 0.14.0 is cut and tagged (2026-11-29) with the 2026-11-29 audit (item 75, D90) and the five follow-ups Carlo took as "defaults": push `main` with its tag, then on each instance a Time Travel bookmark and an export, migrations 0029 to 0032, and the deploy; no new setting, no demo reseed. 0.13.0 is live on both instances (2026-11-26) with item 74 (points that follow a game's complexity, D89; migration 0028; checked live: both footers say v0.13.0, the demo's plays page `x-box-cache: miss`, then `hit`). The two exports taken before 0028 sit in the instance clones' `backups/` folder outside the repo, waiting for Carlo's go-ahead to delete. Carlo announced the app on Threads and r/phboardgames on 2026-11-25. D1 reads after the announcement were checked on 2026-11-26 and stay far under the free plan's 5 million a day (session log). The private instance's shelf hasn't been opened signed in since 0.10.0: open it, then delete the two exports taken before 0026, which sit in the instance clones' `backups/` folder outside the repo (the two from before 0025 were deleted 2026-11-25). If demo traffic still threatens the account's shared D1 limit, D88 names the two options Carlo didn't take: the demo on its own Cloudflare account, or the paid plan. Testers' question about a night's Here button (session log, 2026-11-21) waits on Carlo; a "Stayed home?" toggle was suggested, not built. Next, a plan for the ranks-file search index; item 46 (moving a group between instances, D68) is low priority. Passkeys and the two-ended complexity range are off the list, and the catalog CSV export went back to the PRD's list (Carlo, 2026-11-11 and 2026-11-12). The PRD's "Planned or possible" list also has filling in details with an AI chatbot (a maybe).

Agents: tick items as they're done, add a line to the session log at the bottom, and move assumptions to "Verified" with a date and source when you confirm them.

## Recorded values

Not secret. Secrets never go in this file.

| Item | Value |
|---|---|
| GitHub repository | `https://github.com/muymra/box-populi`, public, branch `main` (given on the BGG application) |
| License | MIT (DECISIONS D22) |
| Cloudflare Pages projects | `box-populi`, the public demo. A second, private project serves Carlo's groups and is deliberately not named here. Both are classic Pages projects (`--force`, see SELF_HOSTING.md). |
| Production URL | `https://box-populi.pages.dev` (demo) |
| D1 database name and id | `box-populi`, `082d8def-1901-4a9c-bd64-5dfb85b5cf4f`, region APAC (the demo's) |
| Production migrations | `0001_init.sql` to `0028_points_by_complexity.sql` on both instances (0029 to 0032 written for the next release, applied locally only) (0012 to 0016 with 0.4.0 on 2026-11-09, 0017 to 0019 with 0.5.0 on 2026-11-10, 0020 with 0.6.0 on 2026-11-11, 0021 with 0.7.0 on 2026-11-12, 0022 to 0024 with 0.8.0 on 2026-11-13, 0025 with 0.10.0 on 2026-11-20, 0026 and 0027 with 0.12.0 on 2026-11-25, 0028 with 0.13.0 on 2026-11-26) |
| Versions (D44) | Tags `v0.1.0` to `v0.14.0`; v0.13.0 is live on both instances. Each version's notes are in CHANGELOG.md and its GitHub release. |
| BGG application | approved 2026-11-09; the token is live on Carlo's private instance (see Verified). The demo runs without BGG. |

## Open

46. [ ] Move a group to another Box Populi (Carlo, 2026-11-10: "as for importing exported data to another instance, plan for it too. this can be low priority for now as it's further in the future"; planned, low priority). The CSV exports stay as they are, for spreadsheets; they're lossy (names not ids, no points scheme, links, corrections or lowest-score-wins) and won't be read back. Instead:
    1. **A group bundle.** The owner downloads one JSON file from the Group tab ("Move this group to another Box Populi…", with "Tell the group first: their names, plays and nights go with it"). Format `box-populi-group`, version 1: the group (name, points scheme, co-op rule, filler limits, stale window, nights setting, chat link (D78)), members (name, role, join order, so colours carry over), games (BGG id and name, or a typed-in game's own details), the group's corrections and rulebook links (with who added them, by name), plays (date, game, night, co-op result, lowest-score-wins, players with place and score, guests by name) and nights (name, date, start, host, description and picture addresses (D77), people with going and came, bring list with who brings and stayed home). Never: PINs, sessions, sign-in links, the join code and link key, anyone's shelf, wishlist, favourites or Play soon (those are the person's, not the group's), or anything from BGG beyond ids and names.
    2. **Start a group from it.** On the new instance, Create a group (under its `GROUP_CREATION` rule) gets "From a Box Populi file": pick the file, see what's in it (members, plays, nights, games found by BGG id or coming in by name), say which member you are, and create. It always makes a new group, so a file can't be imported twice into one. The browser reads the file and sends it in parts of about 500 plays, written with `json_each` like the collection import, so no request goes near the CPU or D1 limits; a file over 5 MB is refused.
    3. **People claim their names.** Everyone but the importer arrives as an entry with no way in, like a member without a PIN today. At the new group's front door they tap their name and the owner makes them a sign-in code (D48), then they pick a PIN. Someone already on the new instance is merged instead: the owner merges the imported entry into their account with "Merge into another entry" (D48), which needs one exception to D65, settled in D68: an entry that came in with a group file, was never signed in to and owns nothing outside this group's history may merge into a member who's in other groups too, after the guest plays confirmation (D37) lists what moves.
    4. **Games.** With BGG on, a game matches by BGG id or comes in as a stub whose details load through the instance's own token and pacer, like an import. With BGG off, it comes in as a BGG game waiting for details (D68, agreed with Carlo as long as it keeps to BGG's terms, checked): id and name, marked as from BGG, so the footer credits BGG as D30 asks, and its details load if BGG is turned on later.
    5. **Shelves move per person**, as they can today: each member downloads their games from Your account and pastes them into "Paste a list" on the new instance.
    6. Before building: re-read BGG's terms for changes, and add who may export (the owner, by default) to D68; a privacy page line (an owner can move the group's history to another host), and SELF_HOSTING.md "Moving a group". Tests: a round trip (export, import into a fresh database) gives the same standings, nights, who came and links. About two days.

## Done

One line per item; the planning detail is in DECISIONS.md and the session log. The code cites some of these numbers (29, 38, 42, 45), so they never change.

- Setup (2026-11-06): the BGG application (approved 2026-11-09), Cloudflare projects for both instances, the repository (MIT), the SvelteKit 3 scaffold and the first deploy.
1. [x] Migration `0001_init.sql`, `db.ts` and the `node:sqlite` test adapter.
2. [x] `instance.ts` with validation and the missing-setting page.
3. [x] Identity without accounts (D25).
4. [x] Create a group, join by code and link, rate limits, the invite box.
5. [x] The BGG client, its fake, `BGG_MODE=off`, `parse.ts` and `poll.ts`.
6. [x] The Add games page: BGG search, adding in one tap, entry by hand.
7. [x] The demo seed, invented games.
8. [x] The catalog endpoint with its ETag, the filters and the shelf.
9. [x] The game page, with expansions and the BGG credit.
10. [x] Removing a copy, leaving a group.
11. [x] BGG collection import and the hydrate loop.
12. [x] The picker, with who's here.
13. [x] Links, and the generated ones.
14. [x] Group settings and roles.
15. [x] `/admin`.
16. [x] The demo group live at `/demo` (2026-11-06).
17. [x] The wishlist and the Wanted tab.
18. [x] Lending.
19. [x] The account page.
20. [x] Polish: empty states, `/privacy`, README screenshots.
21. [x] SELF_HOSTING.md followed from scratch into a second project (2026-11-06).
22. [x] Signing in and inviting reworked: the front door and PINs (D46, D47).
23. [x] Who goes first, the dice and the leaderboard redesigned.
24. [x] Archiving a group (D50).
25. [x] Admin recovery tools (D48).
26. [x] Link previews (D72): the home page, a group's link, the demo and sign-in, with the cube mark in the theme's colours or the instance's logo.
27. [x] Find on BoardGameGeek (D57).
28. [x] A guide to BGG's application form (SELF_HOSTING.md step 1).
29. [x] Game titles on the shelf on hover.
30. [x] Expansions that change the player count (D73): the shelf's players filter, Play tonight and the game page.
31. [x] Ask BGG less (D58).
32. [x] Inside the free plan's CPU time (D59).
33. [x] Batched reads (D60).
34. [x] Member profiles (D61).
35. [x] Box art at its own shape, cubes with depth.
36. [x] Favourites (D63).
37. [x] Play soon (D64).
38. [x] Guest plays to a member (D37).
39. [x] Complexity on BGG's five levels (D62).
40. [x] Hiding games per group (D66).
41. [x] The 2026-11-09 audit (D65).
42. [x] Logging a play to a past game night (D67).
43. [x] Looking back on a game night: who came (D67).
44. [x] The docs check: stale claims fixed, then the tidying Carlo approved (2026-11-10).
45. [x] Past game nights and long histories: the plays page a page at a time, its leaderboard in SQL (D70), older years, "Past nights" from the Game night tab, exports that join.
47. [x] Your marks managed from your profile.
48. [x] Member colours that stay put (D69).
49. [x] The audit before 0.5.0 (D70).
50. [x] "Something went wrong" ticking a play's game night while editing it (Carlo, 2026-11-10). In the browser, not the server: the save worked, then `update()` reset the still-open form, the day chips' `bind:group` set the date to null, and the form failed to draw. Fixed with `reset: false` in PlayForm; a trap in AGENTS.md.
51. [x] Co-op wins count as wins and 1 point each (Carlo, 2026-11-10, D37).
52. [x] Play rules, fillers, the stale window and seven instance values as settings (Carlo, 2026-11-10, D71; migration 0020).
53. [x] The 2026-11-06 audit's low-priority list (for 0.7.0): screen-reader names, announced status messages, 44px touch targets, the picker at 360px, page titles, the theme picker's and copy buttons' failures, game-page state.
54. [x] The owner's count (D75) in "Download your games" (for 0.7.0).
55. [x] A night's "Suggest three" counts expansions like Play tonight: the going members' and the bring list's (D73, for 0.7.0).
56. [x] Installable on a home screen (D76, for 0.7.0): a manifest and no service worker, the cube mark as its icons, opening to the group last open on the device.
57. [x] A game night's description and pictures (Carlo, 2026-11-13, D77; migration 0022, with 0.8.0).
58. [x] A group chat link, for members only (Carlo, 2026-11-13, D78; migration 0023, with 0.8.0).
59. [x] Probation for new members and suspending a member (Carlo, 2026-11-13, D79; migration 0024, with 0.8.0). Planned by a subagent; Carlo's answers in D79.
60. [x] BGG details refreshed after 30 days, from the shelf in the background (Carlo, 2026-11-13, D80). No migration.
61. [x] A Modern Web Guidance audit of the frontend (Carlo, 2026-11-13, D81): native `<progress>` bars, CopyButton announcing through the status region, and a browser support rule in AGENTS.md.
62. [x] "Fillers too" on a night's "Suggest three" (Carlo, 2026-11-19; his defaults: a checkbox, up to three, no split tables, never a game in both rows). No migration.
63. [x] The catalog's expansion links read without a quadratic join (2026-11-19): both instances were down from D1's daily read limit; see the session log. No migration.
64. [x] Fewer rows read at the planned scale (Carlo, 2026-11-19: "fix everything" after an audit; D82, migration 0025): the shelf check from the game's side, kept standings, play histories and catalogs, the refresh asking only when due, partial and foreign-key indexes, Wikidata writes only on change. With 0.10.0.
65. [x] Play soon on the Wanted tab (Carlo, 2026-11-20: "maybe a list of what wants to be played soon can fall under the 'wanted' section?"; D83, his defaults: counts never names, shelf games only, both shelves first eight then more). No migration. A demo reseed gives the demo its marks. With 0.11.0.
66. [x] A wish whose game reaches the shelf is asked about on the Wanted tab, not turned into a Play soon mark (Carlo, 2026-11-20, asking whether a wish should convert and how that meets the cap of five; D84, his defaults: ask, Wanted tab only, keep the wish). No migration, no new write paths. With 0.11.0.
67. [x] A night's page no longer sends every member the games the people going marked Play soon (found by the D83 review; Carlo: "fix the leak"). Only the viewer's own marks, and others' marks on the viewer's own games when they're going. With 0.11.0.
68. [x] A touch no longer preloads a page (Carlo, 2026-11-21, the first of three options; D85): a finger landing on a game tile to scroll the shelf loaded that game's page, about 1,200 game pages a day on the private instance. With 0.11.0.
69. [x] The game page's owners of a base game's expansions through `copyOnShelf` (Carlo, 2026-11-21: "put it in 0.11.0"; D82): `expansionOwnersRead` in `games.ts` starts from `game_bases` and the expansions' copies, where the `group_copies` query read 42 rows a run, about 1,000 runs a day. With 0.11.0.
70. [x] Members who've been away (Carlo, 2026-11-22, D86, his seven defaults; migration 0027): "Away members" on the Group tab, off unless turned on, 6 months (1 to 24), an "Away" list, away members last in the pickers, a second switch that takes their games off the shelf (`memberships.off_shelf`, kept by visits, plays, nights and a daily refresh), and "Mark as around". With 0.12.0.
71. [x] Teams in the play log, two or more (Carlo, 2026-11-22, D87; migration 0026): a fourth result, Teams, ranked by place with no team scores; team plays grouped in plays lists, same-team plays counted apart on profiles, a `team` column at the end of the plays export. With 0.12.0.
72. [x] The demo's pages cached per data centre for signed-out visitors (Carlo, 2026-11-25, option 2 of four before announcing the app; D88): `page-cache.ts`, `pageCache()` in the platform modules, five minutes, `x-box-cache: hit|miss`. No migration. With 0.12.1.
73. [x] The plays page 25 plays at a time, down from 100 (Carlo, 2026-11-25, option 3; D88). No migration. With 0.12.1.
74. [x] Points that follow a game's complexity (Carlo, 2026-11-26, D89, his five defaults; migration 0028): a group setting on the plays page, off to start; every point a play gives, co-op wins included, times its game's level (Light ×1 to Heavy ×5, the weight rounded to the nearest whole number), 1 for a game with none; triggers count the kept leaderboard again when the setting or a played game's level changes. With 0.13.0.
75. [x] The 2026-11-29 audit (Carlo: "perform a full audit, look for security issues, performance improvements, reduction in resource usage and calls, code refactoring where possible, then test everything after"; D90): PINs that are first guesses refused when chosen and a PIN change signing out other devices, Find on BoardGameGeek for full members only, smaller security fixes, fewer rows read on catalog builds, profiles, the group layout, the BGG refresh and play edits, browser fixes, and a refactor around `requireRole`'s actor. Then his "defaults" on six follow-ups (five built, migrations 0029 to 0032): a suspension that outlasts leaving, plays before this year kept apart, each member's play history under their own counter, the refresh walking an index, and last played and favourites served apart from the catalog.
- Error references (Carlo, 2026-11-10: "our errors should include a few details or error codes... keep it visually minimal"): an unexpected error's page shows "Error 500 · ref K7M4PQ", and the log line carries the same reference with the error.

## Unverified assumptions

From memory when the docs were written. Check each before relying on it, then move it to "Verified."

| Assumption | Used in |
|---|---|
| `thing` returns `poll-summary name="suggested_numplayers"` with `bestwith` and `recommmendedwith` results, in text like "Best with 3–4 players" | `poll.ts` |
| No `thing` field the app shows is marked "source designated as Wikipedia", whose text BGG's API terms put under CC BY-NC-SA 3.0 (needs a look at real `thing` XML) | Game page description |
| BGG search results carry no images | Search flow |
| BGG collection returns 202 while preparing | Import polling |
| BGG XML details: zero for unknown, double-encoded descriptions, "N+" poll rows, `inbound="true"` on an expansion's base link | `parse.ts`, `poll.ts` |
| Cloudflare free tier: 100k requests, 5M D1 rows read, 100k rows written per day; index updates count as writes; 50 subrequests per request | Scale budget, D09, D10 |
| D1: 100 bound parameters per statement, no named parameters, foreign keys on by default, `batch()` is transactional | `db.ts`, migrations, tests |
| Pages Functions have no cron triggers | Lazy cleanup |
| Vercel and Netlify serve the built app and Turso works through `@libsql/client/web` (built, not deployed) | `platform.libsql.ts`, SELF_HOSTING.md |
| On an iPhone, a home-screen app keeps its own cookies apart from Safari's, and opens at the manifest's `start_url` in its own window (WebKit bug 181849 and developer reports; not tried on a device) | D76, PRD "Home screen" |
| The Docker image builds and runs (no Docker on the dev machine; the Node build itself was run) | `Dockerfile`, `compose.yaml` |
| Caddy's `encode` leaves a weak ETag as it is, so the catalog still answers 304 behind it (D90) | `Caddyfile`, the catalog endpoint |

## Verified

| Fact | Checked | Source |
|---|---|---|
| Wikidata search works on the live instance (after the fetch fix) | 2026-11-06 | Carlo, on his private instance |
| Group themes, and "Play tonight" setup links, work on the live instance | 2026-11-06 | Carlo, on his private instance |
| A deployed Pages project reads `vars` and the D1 binding from `wrangler.jsonc` | 2026-11-06 | Both production instances run on them |
| `wrangler d1 export` works for backups, also by binding name (`DB`) | 2026-11-06 | Exported the demo database |
| BGG requires a registered application and a bearer token for nearly all XML API use; approval may take a week or more | 2026-11-06 | BGG "Using the XML API" page, via search summary (the page blocks automated fetches) |
| BGG expects third-party code to let each user supply their own token | 2026-11-06 | same |
| BGG data is licensed for non-commercial use only, must be credited with the "Powered by BGG" logo, may not be modified, and may not be used to train AI | 2026-11-06 | BGG "XML API Terms of Use" wiki page, via search summary |
| Commercial use includes payments of any kind, ads, merchandise, and supporting another commercial enterprise such as a convention, even non-profit | 2026-11-06 | BGG "BGG XML API Commercial Use" wiki page, via search summary |
| Third-party services that let other applications access BGG data are prohibited; libraries should let each application set its own token | 2026-11-06 | BGG "Using the XML API" and terms, via search summaries |
| Wikidata: 4,759 items with a BGG id (P2339), 2,246 with minimum players (P1872), 2,226 with maximum players (P1873), 668 with an image (P18) | 2026-11-06 | SPARQL query against query.wikidata.org |
| In `vite dev`, the adapter emulates `cloudflare:workers` (`env` from `wrangler.jsonc` and `.dev.vars`, `waitUntil` as a no-op) | 2026-11-06 | adapter source and a running dev server |
| Catalog payload: 432 games is 225 KB raw, 22 KB gzipped, so about 77 KB compressed at 1,500 games | 2026-11-06 | demo data, `curl` plus `gzip -9` |
| Catalog ETag revalidation answers 304 | 2026-11-06 | `curl` with `If-None-Match` |
| SvelteKit 3 differences listed in AGENTS.md | 2026-11-06 | svelte.dev migration guide, generated scaffold |
| The live BGG client works against BGG: search, `thing` batches of 20, the bearer token and the instance pacer. Hydrate upgraded Wikidata games with BGG ids to full BGG data (images, players, weight, best-at, mechanics) with no errors in the logs | 2026-11-09 | Carlo's private instance, `wrangler pages deployment tail` and D1 counts |
| BGG is "still determining exact usage limits"; its older wiki says throttling returns 500 or 503 and that 5 seconds between requests sufficed | 2026-11-06 | "Using the XML API"; BGG XML API2 wiki, via search summaries |
| The twelve theme palettes may be reused: MIT, except Tokyo Night (Apache-2.0); Gruvbox's MIT is stated in its README; credited in README.md | 2026-11-10 | Each project's LICENSE or README, via the GitHub API |
| BGG's terms, read in full from copies saved in a browser: no limit on how long data is kept and no required refresh; AI use of BGG data barred for any purpose, not only training; no hidden text or meta tags with BGG's name; `thing` takes at most 20 ids; requests go to the host without `www`; the ranks CSV is licensed as part of the API. TECH.md "Access and terms" updated to match | 2026-11-13 | XML API Terms of Use, Commercial Use, XML API2 wiki and Terms of Service, saved by Carlo |
| BGG's "Powered by BGG" logo comes as an SVG in colour and reversed (white type, for dark grounds), 342×76, and the Terms of Use ask that it be "sized so the text is easily legible" | 2026-11-11 | Carlo's downloads from BGG; the Terms of Use via a search summary of a BGG wiki mirror |
| D1 Time Travel gives a bookmark to roll back to before migrating (taken, not yet restored from) | 2026-11-09 | The 0.4.0 deploys on both instances |
| Pages show on phones without horizontal scrolling at 360 and 390px: 12 pages signed in, with touch emulated | 2026-11-12 | Windows Chrome over CDP (`Emulation.setDeviceMetricsOverride`), on `pnpm dev` and on the production build |
| D1's free daily read limit belongs to the account: one instance using it up takes down every instance on the account until midnight UTC | 2026-11-19 | `wrangler pages deployment tail`: "Your account has exceeded D1's free tier daily row read limit"; both instances answered 500 |
| The Cache API (`caches.default`) keeps responses for Pages Functions on `*.pages.dev` | 2026-11-25 | `x-box-cache: hit` and `cf-cache-status: HIT` on the live demo after 0.12.1 (D88) |
| Cloudflare weakens the catalog's ETag when it compresses the response (`etag: W/"demo.…"` with `content-encoding: br`), so browsers send `If-None-Match` back weak and D82's `W/` compare is needed for the 304 | 2026-11-20 | `curl -s -D- -o /dev/null --compressed` on the live demo's catalog |

## Measurements to record

- Time for a real import of Carlo's collection, start to fully hydrated.
- D1 rows read and written for one catalog load and one full import (from the Cloudflare dashboard).

## Known issues

None open.

## Session log

Entries since the last release; older ones are in [docs/history/session-log.md](./docs/history/session-log.md).

- 2026-11-29: the full audit Carlo asked for (item 75, D90). Four reviews in parallel; fixes for 7 security findings (5 built, the rejoin-after-suspension one and a `/me?deleted=` banner left: the first needs a migration and his call, the second shows only escaped text), measured read savings (catalog build 18,583 to 14,802 rows, another member's profile 13,337 to 8,990, group layout 429 to 378, on invented planned-scale data), browser fixes and the refactor. `pnpm test` and `pnpm test:libsql` 704 each, `pnpm check` clean, all four build targets build, `pnpm audit` clean; pages opened in `pnpm dev` as Chen, signed in. In the local sandbox Chen's PIN is now 482913 (`pnpm db:sandbox` resets it). Not committed.
- 2026-11-29: Carlo's "defaults" on D90's six follow-ups: five built with migrations 0029 to 0032 (applied to the local database only), the sixth skipped. Measured on the invented planned-scale data: All time after a play 62,014 rows to 17,435; the refresh search 19,000 to 69 for the big group; a catalog build 14,802 to 11,298, and a play or heart now sends 4 KB of marks instead of the 107 KB catalog. Both test suites 713, `pnpm check` clean, all four builds; in `pnpm dev`, Ivo (suspended) left and rejoined and came back suspended, and the shelf's favourites and not-played filters work from the marks. The demo and sandbox seeds now clear kept suspensions and start `marks_version` at the seed's time, as they do `catalog_version`, so a reseed never leaves a browser with old marks; the local demo was reseeded to check it. Not committed.
- 2026-11-29: before cutting 0.14.0, migration 0030 now also deletes the play histories kept under the group's counter (`plays_cache` "outcomes ..."): the members' new counters start at 0 and could later reach an old row's number and pass a stale history as current. A migrations test covers the upgrade. Both suites 714, `pnpm check` clean.
