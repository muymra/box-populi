# Decisions

Choices already made, with the reason and what would make them worth revisiting. Agents don't reopen these without Carlo. New entries go at the end with the next number and a date.

## D01. Name: Box Populi (2026-11-06)

A pun on *vox populi*: the people's game box. Chosen over Shelfish, Shelf Control and Whose Box.

## D02. Open source and self-hosted (2026-11-06)

The code goes on GitHub. Each hoster deploys to their own Cloudflare account with their own Google and BGG credentials. Carlo's instance serves his group and the public demo; it isn't a service for others.
**Why:** nobody should depend on one person's copy staying up.
**Revisit if:** a hosted service is ever wanted, which also needs BGG's commercial terms.

## D03. Cloudflare Pages and D1 (2026-11-06)

**Why:** free tier, no server, and Carlo asked for pages.dev.
**Revisit if:** cron jobs or the rate limiting binding become necessary. Cloudflare pushes Workers with static assets; moving means swapping the adapter and config file.

## D04. SvelteKit, Svelte 5, raw SQL (2026-11-06)

Planned on SvelteKit 2; built on SvelteKit 3, which `sv create` scaffolded because it had been out for a month (D24).

**Why:** form actions and server routes in one project, small bundles for phones, about ten tables that don't justify an ORM.

## D05. Google sign-in through arctic, own sessions in D1 (2026-11-06). Superseded by D25.

Not Lucia (deprecated), not an auth vendor. `oauth_accounts` is keyed by provider so Discord can be added.
**Why:** no third-party service per hoster beyond Google itself.

## D06. Five-character join codes (2026-11-06)

31-character alphabet without 0, O, 1, I, L. About 28.6 million codes. Failed joins rate-limited at 5 per 10 minutes per user.

## D07. Copies belong to users (2026-11-06)

A user's games appear in every group they're in. Leaving a group hides them from it.
**Revisit if:** someone needs a collection hidden from one of their groups (PRD open question 1).

## D08. Roles on memberships (2026-11-06)

One owner per group, enforced by a partial unique index; any number of co-admins (`admin`). Ownership transfer is a demote-then-promote batch.

## D09. Catalog filtered in the browser (2026-11-06)

The server sends a group's whole catalog as JSON with an ETag from `groups.catalog_version`; filtering, sorting and the picker run client-side.
**Why:** at 50 members and 1,500 games per group, SQL filtering per keystroke would spend D1's free daily read budget in a few hundred queries.
**Revisit if:** compressed payloads pass about 300 KB, or groups grow well past 1,500 games.

## D10. One row per game, tags as JSON columns (2026-11-06)

Mechanics, categories, alternate names and expansion links are columns on `games`, not rows.
**Why:** a large group's import day would otherwise write 50,000+ rows against a 100,000-per-day free limit.

## D11. Rules and videos are member-added links (2026-11-06)

Plus a generated YouTube search link per game.
**Why:** BGG's XML API exposes neither files nor videos.

## D12. BGG images are linked, never copied (2026-11-06)

Thumbnails in lists, full image only on the game page, lazy-loaded, with a placeholder when an image fails. Details in TECH.md under "Images."
**Why:** no BGG guidance on outside display was found either way. Uploaders keep the rights to their images, so copying them is the riskier choice, and linking lets BGG refuse. Load is small: a few groups, CDN-served thumbnails, cached by browsers. The BGG application discloses it.
**Revisit if:** BGG objects or publishes guidance. Then images go behind a setting, off by default.

## D13. Import creates stubs, the client drives hydration (2026-11-06)

Copies appear at once; the client calls `/api/bgg/hydrate` for 20 games at a time.
**Why:** a 1,000-game import can't run in one request without a long blank wait, and a failure halfway would lose everything.

## D14. Expansions are hidden by default and listed under their base game (2026-11-06)

## D15. Complexity buckets: light under 2, medium 2 to under 3, heavy 3 and up (2026-11-06). Superseded by D56: heavy starts at 4.

## D16. A copy lent to a group member stays available (2026-11-06)

Only loans outside the app hide a game from the availability filter.

## D17. Public read-only demo group (2026-11-06)

Seeded per instance by `scripts/seed-demo.ts`, optional for hosters. The generated SQL isn't committed.
**Why:** a portfolio visitor otherwise meets a login wall.

## D18. Every hoster registers their own BGG application (2026-11-06)

No token in the repo, no instance proxying BGG for another. `BGG_MODE=off` lets an instance run on manual entry while approval is pending.
**Why:** BGG registers applications and expects third-party code to take each user's own token. Approval can take a week or more.

## D19. No real BGG data in the repo (2026-11-06)

Committed fixtures are hand-written with invented games; real responses and seed output are gitignored.
**Why:** BGG's terms license the data for non-commercial use and prohibit AI training on it. A public repo is both a redistribution and a crawler target.

## D20. Instance admins manage without reading (2026-11-06). Narrowed by D25: no emails, so no user lookup or bans.

`/admin` shows totals and per-group counts. It never shows members, emails, codes, collections, links or wishlists. User lookup takes an exact email only. Every action needs a reason and is logged.
**Why:** hosters need abuse and capacity controls; members of a group shouldn't have to trust the hoster's curiosity. The privacy page says the hoster can still read the database directly.

## D21. Instance admins come from a secret, not the database (2026-11-06). Superseded by D25: now an `ADMIN_KEY` secret.

`INSTANCE_ADMINS` lists verified Google emails.
**Why:** no bootstrap problem (who makes the first admin?), and revoking is a redeploy.

## D22. MIT license (2026-11-06)

Public repository at `https://github.com/muymra/box-populi`.
**Why:** simplest terms for a portfolio project others may self-host. AGPL was the alternative, which would require anyone running a modified public instance to publish their changes. The code license doesn't change BGG's data terms; BGG data stays non-commercial on every instance.

## D23. Built to BGG's terms (2026-11-06)

A review against BGG's API terms, commercial-use page and API wiki produced these rules:
- Requests are spaced at least two seconds apart across the instance through a D1-backed pacer, and the whole instance backs off on 429, 500 or 503.
- Player-count data comes from BGG's own poll summary.
- Weight is shown at BGG's precision.
- A footer on every page credits BGG and disclaims affiliation.
- There is no public API.
- The CSV export carries no BGG statistics.
- No ads, payments or donation links.

TECH.md "Access and terms" maps each rule to the plan.
**Why:** an application that breaks BGG's terms risks the token, and every hoster inherits the code's behavior.
**Revisit if:** BGG publishes concrete rate limits or attribution specs.

## D24. Toolchain as built: SvelteKit 3, pnpm, wrangler.jsonc, node:sqlite (2026-11-06)

- **SvelteKit 3.1 and adapter-cloudflare 8**, the current versions when the project was scaffolded. Staying on 2.x would have meant starting a new project on the previous major.
- **pnpm.** On Carlo's WSL machine, `npm` resolves to the Windows install and fails on Linux paths; the Linux pnpm works.
- **`wrangler.jsonc`** rather than TOML, because that's what the scaffold and Cloudflare's current docs use. Gitignored, copied from `wrangler.example.jsonc` on install.
- **`node:sqlite` for SQL tests** instead of `better-sqlite3`. It's built into Node, so there's no native module to compile.
- **Node type stripping for scripts** instead of `tsx`.
**Revisit if:** a contributor's Node lacks `node:sqlite` (it needs 22.13+), or SvelteKit 3 turns out to have gaps for Cloudflare Pages.

## D25. No accounts: join with a code and a name, the device remembers you (2026-11-06)

Replaces Google sign-in (D05) and email-based instance admins (D21), and narrows D20.
- Creating or joining a group asks only for a display name. That creates a person and a long-lived session cookie on this device.
- Each person has a **personal link**, a reusable secret URL that signs them in on another device. It's shown when they join and can be regenerated from their account page, which kills the old one. Only its hash is stored.
- Nobody can issue a sign-in link for someone else, admins included. A person who loses every device rejoins with the group code as a new person and re-imports their games. An admin removes the old entry.
- The instance admin signs in to `/admin` with the `ADMIN_KEY` secret. The admin isn't a user and has no access inside groups.
- No emails are stored. The admin page has no user lookup and no user bans; admins act on groups (suspend, delete).
- Rate limits key on IP address where there's no person yet (joining, creating groups).
**Why:** Google sign-in meant a 15-minute Google Cloud setup for every hoster and a login wall for every friend, which is too much friction for friend groups. With no accounts there's no third party, no email, and sign-in works on preview deploys.
**Trade-offs accepted:** whoever holds a personal link acts as that person, so it should be kept like a password; regenerating it revokes the leak. Lost-device recovery means rejoining.
**Revisit if:** groups want recovery without rejoining. Passkeys were the runner-up.

## D26. Cube shelf visual world (2026-11-06)

Chosen on the Impeccable decision page over the rolled rulebook direction and the category standard. The catalog is the group's cube shelf: games as boxes in square cubes, owner colours along each cube's front edge, a dark label strip for filters, marigold only for active filters and selection. Archivo (self-hosted through `@fontsource-variable/archivo`) and Lucide icons (`@lucide/svelte`) are the two dependencies it adds. The direction contract is in `.impeccable/surfaces/`; DESIGN.md records the built system.
**Why:** Carlo found the first pages utilitarian; the shelf is the product's lead claim made visible.

## D27. Public-sources mode is a hoster option, built later (2026-11-06)

The Wikidata fallback planned for a BGG refusal (TECH.md "If BGG declines the application", steps 3 to 5) becomes a setting any hoster can pick, `GAME_SOURCE=wikidata` with `BGG_MODE=off`, so running an instance doesn't require a BGG application. It goes on the PRD stretch list, not the weekend.
**Why:** Carlo asked for it: applying to BGG is a hassle some hosters will skip, and today they get manual entry only.
**Trade-offs accepted:** Wikidata covers about 4,800 games with BGG ids and has no weight, no best-at counts and few box images, so those groups fill in more by hand.
**Revisit if:** BGG declines Carlo's application, which moves it into the weekend's scope.

## D28. BGG is off until a token exists (2026-11-06)

`BGG_MODE` is optional. Unset, an instance runs with BGG on when the `BGG_TOKEN` secret exists and off when it doesn't (fixtures in development). A new hoster deploys without applying to BGG, and adding the token later turns on search, import and game details with no other change. An explicit `BGG_MODE` still wins, and `live` without a token is still a setup error.
**Why:** Carlo asked for BGG to be an upgrade rather than a requirement; before this, a deployed instance without a token showed a setup error until the hoster set `BGG_MODE=off`.
**Revisit if:** the public-sources mode (D27) is built; an instance without a token could then default to it instead of manual entry only.

## D29. More hosting targets go on the stretch list (2026-11-06)

Docker (Node with a SQLite file) and Cloudflare Workers are planned stretch items; Vercel and Netlify come later. This replaces "no hosting targets besides Cloudflare" in the PRD's "Not doing".
**Why:** Carlo asked which self-hosting options are cheap to support. The Cloudflare runtime is confined to `platform.ts`, and the data layer already runs on `node:sqlite` in tests.
**Trade-offs accepted:** a second build to test before each release, and Docker hosters own their backups. Behind a reverse proxy they must set `ORIGIN` and `ADDRESS_HEADER`, or cookies lose `Secure` and rate limits see one IP.

## D30. The BGG credit shows only where BGG data does (2026-11-06)

The footer credits BoardGameGeek, with the "Powered by BGG" badge and the non-affiliation line, whenever the instance shows BGG data: with BGG on, and with BGG off for as long as BGG-sourced games stay cached. An instance that has never had BGG on, such as the public demo or a new instance waiting for its token, shows no BGG credit.
**Why:** Carlo pointed out that an instance with BGG off was claiming its game data came from BGG. BGG's terms require the credit where its data is used; claiming it elsewhere is simply untrue.
**Trade-offs accepted:** a database check once per isolate on instances with BGG off.

## D31. Public-sources mode is the default while BGG is off (2026-11-06)

Built from D27's plan. With BGG off, `GAME_SOURCE` defaults to `wikidata`: members search Wikidata for games, paste lists that are matched against Wikidata, and can fill in or correct any game that isn't from BGG. `manual` keeps typing only. Games record where their details came from in a new `source` column (`bgg`, `wikidata`, `manual`), added by migration `0002` because `0001` is frozen.
**Why:** Carlo asked to build the plan now: his instance runs without BGG until his application is approved, and typed-in games had no way to get real data or be corrected.
**Trade-offs accepted:** searched titles leave the instance for Wikidata (the privacy page says so). Wikidata knows about 4,800 games, with no weight, play time or "best at" counts; groups fill those in. Wikidata games carry BGG ids, so they upgrade to BGG data once BGG is on.
**Revisit if:** Wikidata's coverage or availability disappoints in use, or another open source appears.

## D32. Hosting targets: Docker, Workers, Vercel and Netlify (2026-11-06)

Built from D29. `BOX_TARGET` picks the adapter and the platform module at build time. Docker runs on Node with a SQLite file through `node:sqlite`; Vercel and Netlify use Turso, the only SQLite-compatible database they can reach without a disk; Workers is the existing Cloudflare build with another config file. New dev dependencies: `@sveltejs/adapter-node`, `@sveltejs/adapter-vercel`, `@sveltejs/adapter-netlify` and `@libsql/client`, each needed by exactly one target and bundled into its build.
**Why:** Carlo asked for all three after D29 planned them. The data layer only had to swap the D1 binding for a wrapper of the same shape, since every database involved speaks SQLite.
**Trade-offs accepted:** the app deletes dependent rows itself (Turso doesn't run cascades over HTTP); two more wrappers to keep in step with the D1 API, guarded by `pnpm test:libsql`; Docker hosters own their backups and HTTPS (Caddy in the compose file). Vercel, Netlify and the Docker image are built but haven't run against real accounts yet.

## D33. No copy notes (2026-11-06)

The PRD's optional note on a copy (such as which edition it is) is dropped; nothing set it and Carlo chose not to build it. The `copies.note` column stays, unused, because applied migrations aren't edited.

## D34. An instance-wide ceiling on wrong join codes (2026-11-06)

Besides 5 misses per network address per 10 minutes, a whole instance allows 100 wrong join codes an hour. A right code never counts.
**Why:** the 2026-11-06 audit found that a per-address limit alone can be shared out: IPv6 hands one connection a /64 of addresses, and many machines can guess together. Five-character codes are 28.6 million; the ceiling keeps a lucky guess about 600 days away with 20 groups.
**Trade-offs accepted:** anyone can block joining on an instance for an hour by sending 100 wrong codes. Joining is rare and the page says to try later; a guessed code would expose a group's names, collections and loans.
**Revisit if:** a busy instance hits the ceiling with honest typos.
**Changed by D65:** the right code was refused too once the ceiling filled, which after D47 locked members out; invite links now carry a key that skips the ceiling.

## D35. Corrections to shared games belong to each group (2026-11-06). Superseded by D54: details are shared, pictures stay per group.

Replaces D31's shared edits. A hand-entered or Wikidata game is still one `games` row, but a group's corrections (name, picture, players, play time, complexity) go in `game_corrections` and only that group sees them. Chosen by Carlo after the 2026-11-06 audit, over locking games that other groups also have.
**Why:** with shared edits, anyone in one group could rename a game or point its picture at their own server for every group that has it, and other groups saw their name.
**Trade-offs accepted:** a person in two groups who fixes a typo fixes it in one; the other group keeps the shared row's version. A group can't blank a detail the shared row has, only replace it. One more table that every group and person deletion has to clear. Edits made to shared rows before this stay on the row.
**Revisit if:** people in several groups find themselves correcting the same game twice.

## D36. Table tools: who goes first and dice, with guests and a nightly reset (2026-11-07)

Carlo asked for a random start player and a dice roller, each an icon-only button in the group bar that opens a modal over the current page. Both share the picker's "who's here", which now takes guests typed in by name, and the device clears who's here 12 hours after the last change (Carlo's choice, over keeping it until changed). Extras chosen with him: hold and re-roll, a coin, the last five results. Left out: a full turn order. Larger groups: the player masks now hold counts up to 30 (was 12), while dropdowns stay at 1 to 12 plus "13+" (Carlo: no long lists of numbers); who's here gives the exact count. Also at Carlo's request: regulars first, ranked by the nights this device ticked them, with the rest of a big group behind "N more"; and a slot machine reel for the start player.
**Why:** these come up at the table every night, where the app is already open. A reset stops last week's people and guests from deciding tonight's player count.
**Trade-offs accepted:** who's here stays per device, so two phones at one table can disagree, as before. A group that meets twice in a day starts from the earlier selection. Dice and results live in memory, so a reload starts over. The group bar's icons cost the group name room: with the play log's trophy as a third icon, the group tabs stay in the bottom bar up to 900px instead of 760px.
**Revisit if:** groups want who's here shared between phones, which belongs with the "Game night" stretch item.

## D37. The play log: podium points for fun, members on the leaderboard, CSV out (2026-11-07)

Carlo asked for logged plays with scores or wins, arbitrary points for the podium and a leaderboard "for funsies", exportable. He took the defaults offered: co-op plays count as plays but score nothing; guests appear in plays but not on the leaderboard; it lives on its own plays page, reached from a trophy icon in the group bar (Carlo, after first trying it from the Group tab) and from game pages, with the group tabs moving to the top bar at 900px instead of 760px so three icons fit; last place never scores; only games on the shelf can be logged; the export defaults to plays you were in; CSV only.
**Why:** a leaderboard everyone can glance at is the fun part, and points worked out when shown let a group change its mind about them. Guest names aren't identities, so ranking them would merge or split people. BG Stats, a popular play-tracking app, imports files only in a format it doesn't document, and BGG has no official way to write plays, so CSV is the one export that works everywhere.
**Trade-offs accepted:** no BG Stats or BGG export; people who log there type plays twice. A game removed from every shelf keeps its plays but can't get new ones. Points reward playing often as well as winning.
**The export and BGG's credit (Carlo, 2026-11-07):** the CSV names BoardGameGeek only on rows whose game details came from BGG, in a `game_data_from` column, and leaves BGG titles as BGG gives them; the formula guard applies only to text people typed.
**Revisit if:** someone needs plays in BG Stats or on BGG (the `.bgsplay` format seen in third-party converters is the starting point), or wants games played elsewhere logged.
**Co-op wins count (Carlo, 2026-11-10):** a co-op win is now a win and 1 point for each player at the table; a loss is neither. The point is a fixed number that doesn't follow the group's points, so it stays small next to a podium. Both the point and whether it's a win are group settings since D71. Wins count on the leaderboard (where they're the first tiebreaker) and in a member's plays and wins, matching the export's `won` column, which already said yes. "You and Bram", a profile's win rate by table size and a game page's "Most wins" stay competitive. Carlo chose this over keeping co-op at zero, which the draw rule suggested (a co-op win is everyone sharing first with nobody below). Trade-off: points and wins lean further toward playing often, and a solo co-op win counts where a solo competitive play doesn't. `COOP_WIN_POINTS`, `seatPoints()` and `seatWins()` in `src/lib/plays.ts`.
**Guest plays to a member (Carlo, 2026-11-09):** a guest who joins later can take over their guest plays, so their points and wins count; the leaderboard works points out from the plays, so nothing else moves. The owner or a co-admin links them from the member's row on the Group tab, never for themselves (a self-claim could take someone else's wins), picking the guest names used and unticking any play or night that was someone else with the same name (`guest-plays.ts`, permission `link_guest_plays`). Seats with places and scores, nights (as going) and games brought move; a play or night that already has the member, or two of the picked names, is skipped and named. Only that group's plays and nights move. No undo, since the confirm step lists everything that moves.

## D38. Game nights: plan in the app, play from what's brought (2026-11-07)

Carlo pointed out that Play tonight treated everyone's whole collection as if it were in the room, while groups pick what to bring before the night and choose from that pool on the spot; his group plays at a café, where only brought games exist. Research: most groups play at home (host's shelf plus a few brought games), many at cafés and stores; the common habit is bringing a shortlist and choosing on the night. Of two options, a plan kept in a shareable link versus a game night kept in the app, Carlo chose the app, with the history of nights going into the play log. Defaults he accepted: any member plans a night unless the group limits it to the owner and co-admins (`groups.nights_by`); several nights can be planned; anyone going can put a going member's copy on the list and that member can take it off; a guest's game, or anything unplanned, is added by title; with no night planned Play tonight works as before and says so; who's here comes from the night on its date and the 12-hour reset applies otherwise; the planner and co-admins edit or delete a night, and deleting it keeps its plays.
**Why:** the pool is what's physically there, which the picker, fillers and split tables must respect. One plan everyone sees beats links that go stale in the chat.
**Changes D37:** a play may be of a game on its night's list even when no member owns it, so a guest's game can be logged; games seen through a night or a play are visible to the group.
**Trade-offs accepted:** no notifications, so people still hear about changes in the chat ("Copy for the chat"). A typed-in guest game is a hand-entered game row with no copy. The 12-hour reset no longer governs a night's date.
**Revisit if:** groups want reminders, or want a venue's own library (a café's shelf) as part of the pool.

## D39. Play tonight: keep and choose games, not only pull them (2026-11-07)

Carlo asked for choosing games by hand in Play tonight alongside the random pull and fillers. Of the options offered he took the defaults: a chosen game takes one of the three places as a kept game, the way a die is kept between rolls, so choosing and keeping are one idea and pulling again fills only what isn't kept; the list shows what fits the limits, with a search over everything in the room that tags why a game is outside them; fillers can be pulled or chosen before any main game; kept games stay on the device until the 12-hour reset. Over the default, he chose to put kept games in the copied setup link (`keep`, `fkeep`), so another phone opens the same lineup.
**Why:** on a night the pool is often a bring list of 6 to 10 games, where seeing all of them beats drawing three, and groups usually settle on one game and want the rest suggested around it. Fillers come first while people arrive, so they can't wait for a main pull.
**Trade-offs accepted:** the lineup still lives on one device; another phone gets it only through the link. A main pull no longer redraws fillers that are already showing.
**Changed the same day:** choosing is search first, at Carlo's request after the first build listed every game that fits (249 on the demo) inline and pushed the lineup off the screen. Nothing shows until someone types, then the 8 best matches, the pattern the night page already uses for its bring list; a room of 12 games or fewer is listed whole.
**Also changed the same day:** choosing by hand has no cap of three (Carlo). Chosen games are added once every place is kept, up to 20 so stored lineups and links stay small; pulls still fill only up to three, so pulling is off with three or more kept. Split tables keep one filler per table.
**Revisit if:** groups want tonight's lineup shared without a link, which would belong on the game night.

## D40. Play tonight knows where the evening is (2026-11-08)

Carlo asked whether Play tonight should let people say where they are. On a game night's date the night's place already decides (D38); without one, Play tonight treated every shelf of the people here as if it were in the room. Of three options (a "Where" choice in Play tonight, a "Plan tonight" shortcut, leaving it), he chose the first: "Everyone's shelves" or "At <member>'s", shown only when no night is planned today. At a member's home, pulls and fillers come from their shelf alone, while choosing by hand still searches everyone here for games they brought. "Somewhere else" is left out: with no bring list there's nothing to pull from, and a planned night covers that case. The choice lives on the device with the kept games (12-hour reset) and in the copied link as `at`.
**Why:** most groups play at someone's home, and pulling a game that's on a shelf across town is the commonest wrong suggestion.
**Trade-offs accepted:** what other people bring to a home isn't pulled from, only choosable; a night planned in the app is still the way to list it.
**Revisit if:** groups want "somewhere else" with a quick list of what's there, which would be a lightweight night. (Revisited the same day: D42.)

## D41. A free-flow evening: a spread, not one table (2026-11-08)

Carlo pointed out that Play tonight sized every suggestion for everyone who's here, as if a big group played one game at one table, when large groups run several games at once and drift between them. A first proposal (a Tables control, lineups per table, assigning people) was too prescriptive: evenings are free-flowing and nobody will assign people to tables. Taken instead, with his defaults after seeing a mockup: in a big room the picker stops assuming one table. Players stays "Any", quick counts ("Starting a game?" 2 to 6+) set it for whoever's starting, and a pull is a spread of group sizes, one game each for 2 or 3, 4 or 5, and 6 or more, labelled with who it suits; fillers spread too, in place of the fixed table split. Choosing by hand and Keep work as before, and kept games cover the size they suit.
**Big room:** more people here than three in four of the room's games take. The default offered was "more than the biggest game takes", which one 10-player party game would keep from ever triggering; nine in ten still treated nine people as one table on the demo shelf (one game in nine takes 10), so the line is three in four.
**Why:** suggestions for whatever group forms, with no table assignment to keep up, fit how evenings actually run.
**Trade-offs accepted:** the size bands are fixed (2 to 3, 4 to 5, 6 or more) rather than worked out from the room; the band a kept game was pulled for is remembered only while the page is open, so after a reload it may move to the first size it's voted best at.
**Revisit if:** groups want the bands to follow the room, or want who's playing what tracked.

## D42. Impromptu evenings: "Somewhere else" and what people brought, tried and dropped (2026-11-08)

Carlo described Play tonight as the impromptu game night, at someone's house or at a café or public venue, and asked whether "Everyone's shelves" meant literally everyone. It meant the members ticked under Who's here (plus copies lent to them), or the whole shelf with nobody ticked; the label became "Everything they own". Of three options for a café (a "Somewhere else" choice with a quick list of what's there, a "Plan tonight" shortcut to a night, leaving it), he took the first with its defaults: Where gains "Somewhere else: only what's brought", with a row for ticking the games people brought from the shelves of the people here, and nothing is pulled there until something is ticked. That row was first "What's here", an optional shortlist on any evening that replaced whatever shelf was in use; Carlo didn't see what it was for next to choosing by hand and asked that it say plainly it's filled with what people bring. So it became "What people brought", and when that still didn't read as something to fill in, "Add what people brought" with an empty dashed slot where the games go and the added games as spines rather than chips (his pick of three mockups): shown at a member's home and somewhere else, hidden with "Everything they own"; at a home the brought games are pulled from on top of the host's shelf (which lifts D40's trade-off that brought games were only choosable), somewhere else they're the whole pool. The list lives on the device with the kept games (12-hour reset, up to 60 games) and in the copied link as `brought`, with `at=elsewhere` or the host's id. Nothing is written to the server, so it works on the read-only demo too.
**Why:** an impromptu evening has no bring list, and pulling from shelves that stayed home is the wrong suggestion away from a member's home.
**Trade-offs accepted:** only games on someone's shelf can be ticked, so a guest's own game or the café's library needs a planned night; the list is per device until someone copies the link.
**Revisit if:** groups want a venue's own library as a shelf, or want what people brought shared without a link.
**Dropped the same day (D43):** simulated user tests found typing in each brought game the costliest step, the list duplicated choosing by hand, and with five games on the table a pull added nothing over reading the boxes. Carlo then framed the tab as planning game nights: a planned night (for today if need be) is the place for a bring list, and the impromptu picker stays light. "Somewhere else" and the brought list are gone; "Everything they own" stays.

## D43. Play tonight is the light, impromptu picker, results first (2026-11-08)

Four simulated user tests of Play tonight (a host at home, a café meetup, a club night of nine, a planned café night; personas working from phone screenshots) agreed on the main problems: a pull looked like it did nothing because the results landed below "Or choose one yourself", about a screen and a half under the button; three tilted hero boxes took two phone screens and dropped complexity and whose copy it was; which games count was buried under a place-like "Where" dropdown; and "N at the table" read as people. Carlo weighed folding Play tonight into game nights and a "live board" that tracks each game from suggested to played, then framed the tab as planning game nights: a future night stays as it is, and an impromptu evening is looser, with nobody keeping the app open or logging everything. So Play tonight stays a device-only picker for evenings with no night planned, rebuilt from a mockup he approved: "Whose games" in place of "Where" (first a row of segments; with nine people here it wrapped onto a second line inside one track, and Carlo picked two segments, "Everything they own" and "At someone's home", plus a "Whose?" dropdown of the people here, over wrapping pills and a single dropdown); the limits on one line with "Fillers too" beside them; one pull button that says what it does next; the results directly under it as compact rows (a small box, players, time and complexity, owners by name, Best at N, Keep and We played this), scrolled into view on a phone; then "Or choose one yourself", then fillers in the same rows. The copy link stays in the panel's head.
**Why:** the pick is the point of the page, and it has to be readable at a glance at the table.
**Trade-offs accepted:** the tilted boxes, the picker's one authored motion, become rows with a short rise; the result rows are new markup rather than the shelf's Spines rows, because they carry Keep, "We played this" and tags.
**Revisit if:** groups do keep the app open through an evening, which is when the live board would earn its place.

## D44. Versions: 0.x until Carlo says 1.0 (2026-11-08)

Carlo asked for versioning without going to 1.x until he says so. Box Populi uses semantic versioning held at 0.x: a minor version for new features, a migration, or a setting a hoster must act on; a patch for fixes only. A version is cut at each production deploy: `package.json` gets the number, `CHANGELOG.md` moves its "Unreleased" lines under it with an **Upgrading** line, and git gets an annotated tag `vX.Y.Z`. Numbering starts with 0.1.0 for the build that went live on 2026-11-07 (`32fd16b`) and 0.2.0 for the work of 2026-11-08. The version is baked into the build (`__APP_VERSION__` in `vite.config.ts`, read through `APP_VERSION` in `#lib/project.ts`) and shown in every page's footer, linked to the changelog, and on `/admin`. SvelteKit's own build id stays separate: the catalog's cache tag needs a value that changes on every deploy, released or not.
**Why:** hosters need to know what they run and what an upgrade asks of them, and bug reports need a version.
**Trade-offs accepted:** a deploy without a version bump still shows the last number; the build id, not the version, is what busts caches.
**Revisit if:** Carlo calls 1.0, or groups run instances far enough behind that the footer should say an update exists.

## D45. The app draws its own day picker (2026-11-08)

Carlo found the date and time fields "very off". The fields themselves had a bug (they took the 13px bold of their small labels, now fixed), but the popups are the browser's: Chrome on Windows draws a grey calendar, phones show the system's, and a page can only switch them between light and dark. He chose the app's own pickers over a time dropdown alone and over restyling the browser's fields. A day is picked from a grid of five weeks (`DayGrid.svelte`), drawn like the shelf, with arrows that page five weeks; planning a night looks ahead from this week, logging a play looks back to it. The start time is a dropdown of half hours from 10:00 to 23:30 with "No set time" first, keeping an odd time a night already has.
A review the same day (Carlo took all seven suggestions) refined it: the grid marks nights already planned and numbers the days that can't be picked; the start time is chips for 19:00, 19:30 and 20:00 with the full list behind "Other…"; logging a play offers the last seven days as chips, with the grid behind "Earlier…", because on a phone the grid pushed "Log it" below the screen; and the grid is drawn in the browser, so "today" is the viewer's and not the server's.
**Why:** the date is part of planning a night, and it should look and behave the same on every device.
**Trade-offs accepted:** a far-off date takes a few taps of the arrows; phones lose their system date wheel; a start time off the half hour can only be kept, not newly set; the grid's days appear a moment after a fresh page load.
**Revisit if:** groups plan nights months ahead, or ask for times like 19:45.

## D46. Joining and signing in, told apart (2026-11-08)

Carlo still likes join codes and links, but people couldn't tell which to use to join a group and which to sign in on another device (STATUS item 22), and a review of the home, join and create screens found the gap where it bites: a member on a new phone opens the invite, types their name again and becomes a second person, because nothing on the join screens mentions the personal link. He chose, from numbered options: the private link is called the **sign-in link** everywhere people see it (over keeping "personal link"), so it reads apart from the group's **invite link**; the join screens have two doors, "New to the group?" with the name field and "Already in it on another device?" sending people to their sign-in link (over one line under the button, and over also checking typed names against the group's); after creating a group, a ready page shows the invite on the dark label beside the creator's sign-in link on the cube, "Only for you", then "Add your games" (over only restyling the form); and the home page's group list became cards with the members' colours, the shelf's size and the next night, with joining by code right there.
**Why:** the code and the link do different jobs, and the screens where people meet them should say so at the moment they'd mix them up.
**Trade-offs accepted:** the code and older docs still say "personal link"; someone who ignores the second door can still join twice, and a group admin removes the old entry; the join page shows the group's game count to anyone with the code.
Later the same day the sign-in pages followed (Carlo's pick of "one sign-in look"): `/signin` is doors with the sign-in link as the main one and joining as plain buttons beside it; a link's confirm page names the person and their groups; welcome and signed-out share one column with the key panel.
**Revisit if:** duplicate members keep turning up, which would earn the name check that was passed over.

## D47. A front door with a PIN (2026-11-08)

The screens of D46 explained the two links, but the model still asked people to save a long link at the moment they least cared, and the link they did have, the group's invite in the chat, made them a second person on a new phone. Carlo compared four ways in from a storyboard (a PIN at the group's door, a code from another signed-in device, passkeys, keeping the link) and took Claude's pick: the group's link is the front door for joining and for coming back. New people pick a name and a six-digit PIN and go straight into the group; returning people tap their name among the members and type their PIN, on any device, even after losing every one. Your account sets or changes the PIN from a signed-in device. The sign-in link stays as a backup Your account can make; it's no longer shown when joining, and the welcome page is gone. Existing links keep working; existing members set a PIN in Your account.
**Why:** people already have the group's link, so it should do the right thing; and nothing should need saving at join time.
**Trade-offs accepted:** anyone with a group's code sees its members' names, to tap their own; a PIN is something to remember; six digits are stored as a salted SHA-256, not a slow hash, because Workers' free plan can't spare the CPU and six digits fall to an offline search anyway, so the protection is the limits on online tries (5 wrong per person per 15 minutes, 10 per address per 10 minutes, 200 an hour across the instance); someone with the code can lock a name for 15 minutes by guessing.
**Revisit if:** names on the door bother a group, lockouts get abused, or groups ask for a way back without a PIN, which is STATUS item 25 (admin recovery, scoped to people in one group).
**Changed by D65:** wrong PINs are counted per group, not across the instance.

## D48. Helping members back in, within one group (2026-11-08)

With the front door (D47), a member who forgets their PIN and loses every device, or who joined again as someone new, needed a way back that didn't let a group admin reach further than their group. Carlo asked for all three of Claude's suggestions: a note on the shelf and a "No PIN yet" tag on the Group tab so existing members set a PIN before they need it; a one-time sign-in code the owner or a co-admin makes for a member (eight characters, once, ten minutes), typed at the door instead of the PIN, then a new PIN; and merging an old entry into the new one, moving games, plays, nights, wishlist, links and edits, keeping the old colour and the higher role. Codes and merging reach whom removing reaches (the owner: anyone but themselves; a co-admin: members), and only people in this group and no other, because a person is one identity across groups while an admin's say stops at their own.
**Why:** a PIN alone leaves no way back after forgetting it; duplicates from before D47 need cleaning up; and the reach of both must stop at the group.
**Trade-offs accepted:** the admin who makes a code sees it and could use it, for ten minutes; someone in several groups can only be helped by themselves, from a signed-in device; a group whose owner loses everything has no way to recover the owner's entry (a co-admin can't reach the owner); a merge keeps the new entry's copy where both owned a game, so the old one's loan note on it goes.
**Revisit if:** codes get misused, or people in several groups need help back in.
**Changed by D65:** the entry merged into must be in this group alone too.

## D49. Only the hoster creates groups, unless set otherwise (2026-11-08)

`GROUP_CREATION` now defaults to `admins` (Carlo): on a fresh instance only the hoster, signed in to `/admin`, creates groups; everyone else joins with a code. `anyone` still opens creation to every visitor. Pages offering "Create a group" (the landing hero, Your groups, `/signin`) show it only when the visitor may.
**Why:** a public site shouldn't let strangers start groups by default; most instances are one group's or a few friends'.
**Trade-offs accepted:** an instance that never set the variable closes creation at its next deploy, so the changelog's upgrade note says to set `GROUP_CREATION=anyone` to keep it open.
**Revisit if:** hosters mostly run open instances.

## D50. Archive before delete (2026-11-08)

Carlo asked for archiving and wondered whether to archive before deleting, and whether an archived group should be read-only or hidden. Claude's view, which Carlo took: read-only, not hidden, because the reason to archive rather than delete is to keep the history to look back on; and deleting only from an archived group, so it takes two deliberate steps, the first undoable. Carlo first chose owner and co-admins for archiving and restoring, then, weighing that one co-admin could freeze the group for everyone and two could undo each other, settled on the owner, plus co-admins once the owner hasn't been in the group for 60 days (`OWNER_AWAY_DAYS`, measured from the owner's last visit), so an abandoned group can still be wound down. He asked that everyone know the rule: the Group tab says it to the owner and to co-admins, with the days left. Deleting stays the owner's. An archived group is read-only for its members (the suspend machinery, with its own banner), its join link closes but its members can still sign in through the door, and it moves to a folded "Archived" list at the end of Your groups. Restoring keeps the same join code. A group the host suspended can also be deleted by its owner without archiving, since it's already closed.
**Why:** groups wind down rather than end; keeping the record costs nothing, and losing it by one tap would.
**Trade-offs accepted:** an owner who stops visiting for 60 days lets co-admins archive and restore (the owner, back, takes the decision again); an archived group's shelf shows its members' current games, not a snapshot; there's no timed purge, so archived groups stay until someone deletes them.
**Revisit if:** groups want an archive that's hidden from members, or a purge after a set time.

## D51. A co-admin can take over from an owner who's gone (2026-11-08)

An owner who forgets their PIN and has no signed-in device, or who simply stops coming, left a group with nobody able to make co-admins, hand over ownership or delete it: co-admins can't act on the owner, and only the owner transfers. Of three options Claude laid out (co-admins take over after 60 days; the host makes the owner a code; co-admins make the owner a code at once), Carlo took the first two together. Here, the first: once the owner hasn't been in the group for 60 days (`OWNER_AWAY_DAYS`, the archiving rule of D50), any co-admin can make themselves the owner, and the owner becomes a co-admin. The new owner can then make the old one a sign-in code if they lost their way in. The 60 days start again from the new owner, so a second co-admin can't take it straight back. The Group tab says the rule to the owner and to co-admins, with the days left, as for archiving.
**Why:** it needs no trust beyond what the owner gave by making someone a co-admin, and it also covers the owner who has left, which is likelier than a lost PIN.
**Trade-offs accepted:** a locked-out owner may wait up to 60 days (D52 is the fast way); an owner who is only on a long break comes back as a co-admin.
**Revisit if:** groups want the owner to name a successor, or a shorter wait.

## D52. The host can make a sign-in code for a group's owner (2026-11-08)

The fast way back for an owner who forgot their PIN and has no signed-in device, whom nobody in the group can reach (D48 codes don't reach the owner). Carlo approved it together with D51. Per group on `/admin`, "Sign-in code for the owner…" takes a reason, writes the admin log, and shows an eight-character code once; it works for 10 minutes at that group's door, for the owner only. The host never sees the owner's name: the owner says which group is theirs. Unlike a group's own codes, it also works for an owner in several groups, since the host isn't one group's admin. The front door tells members without a PIN, and the "Forgot it?" line, that the owner asks whoever runs the site, linking `INSTANCE_CONTACT`; the privacy page says the host can do this and that it's logged. Migration 0011 adds the log action.
**Why:** a lost PIN is fixed in minutes instead of 60 days, by the one person who can vouch for the instance anyway.
**Trade-offs accepted:** this is the one place the instance admin acts inside a group, breaking "admin grants nothing inside groups" (PRD "Instance administration"); the host can't check who's asking from the app, so it rests on knowing the person; it's a reachable path into a group for whoever holds `ADMIN_KEY`, though the host can already read and change the database directly.
**Revisit if:** hosters run instances for strangers, where they can't vouch for an owner.

## D53. The host suspends before deleting (2026-11-08)

A design review of the admin page found that the host could delete a group in one step, from a fold next to suspend, with a warning that left out plays and game nights. Carlo chose to give the host the same two steps owners have (D50): `/admin` deletes only a suspended group, and suspending, which members see and the host can undo, is the first step. The delete warning names the plays and game nights it takes, with counts (counts only, as the rest of the page).
**Why:** a deleted group can't come back, and the host can't see inside it to judge what's lost; suspending already stops whatever prompted the delete.
**Trade-offs accepted:** clearing out abuse takes two actions instead of one.
**Revisit if:** hosters need to remove illegal content immediately, where suspending first leaves it in the database a moment longer (it's already hidden from everyone but members).

## D54. A game's details are shared by every group; its picture stays per group (2026-11-08)

Replaces D35. Filling in or correcting a hand-entered or Wikidata game (name, players, play time, complexity) edits the shared `games` row, so every group with the game sees the fix. The picture stays with the group that set it, as a `game_corrections` row. An editor's name shows only in groups they're in; elsewhere the game page says "someone outside this group". An empty field leaves a value as it is, so a form can't blank a detail. What groups corrected for themselves before this moves onto the game the next time someone saves that game's form, so there's no migration. Carlo chose it after 63 hand-entered games were filled in for one person and 49 Wikidata games turned out to have no play time, gaps every group would otherwise fill on its own.
**Why:** a fix made once reaches everyone with the game, and someone in two groups doesn't fix the same game twice (D35's revisit condition).
**Trade-offs accepted:** whoever can edit a game in one group changes it for every group that has it, mistakes and vandalism included, with no history or undo. A group can't keep its own name or house player count, and complexity is one shared opinion. An edited Wikidata game stops taking Wikidata's updates. Hand-entered games are still visible only to groups where a member has them, so their edits reach only those groups. Pictures stay per group because a picture loads in each viewer's browser from wherever it points, which would show that server the network addresses of other groups' members. Shipped in a patch (0.3.1) at Carlo's call, although D44 counts a feature as minor.
**Revisit if:** edits get vandalised or fought over between groups; then add an edit history that owners and co-admins can undo.

## D55. Members rate complexity as light, medium or heavy (2026-11-08)

The edit form offered 1 to 5, labelled 1 light, 2 medium, 3 and 4 heavy, 5 very heavy, while the shelf filters on three levels (D15). Carlo noticed the two "heavy"s and the "very heavy" no filter has. The form now offers Light, Medium and Heavy, stored in `weight` as the middle of each band (1.5, 2.5, 4) so members' ratings sort among BGG weights. Choosing the level a game already has keeps its stored value, so earlier ratings of 4 and 5 stay as they were. The game page shows the word for a member's rating and keeps "2.31 / 5" for BGG's weight.
**Why:** the form matches the only levels the shelf, the picker and the spines show.
**Trade-offs accepted:** a member can't say "very heavy"; two heavy games rated by members sort as equals.
**Revisit if:** the shelf gets the complexity range slider (PRD cut order item 3), which would want finer values. (Dropped: Carlo, 2026-11-12.)

## D56. Heavy starts at 4 (2026-11-08). Superseded by D62: BGG's five vote labels, rounded

Replaces D15's thresholds. Complexity is light under 2, medium from 2 to under 4, and heavy from 4. Carlo found "3 and up" too broad: heavy should mean really heavy, and BGG's own vote labels call a 3 "Medium" and a 4 "Medium Heavy". A member's rating (D55) is stored as the middle of its band: 1.5, 3 or 4.5. Carlo picked this over heavy from 3.5 and over a fourth level (medium-heavy).
**Why:** "not too heavy" in the picker and the Heavy button on the shelf now leave out only the long, dense games.
**Trade-offs accepted:** Medium covers most of a typical shelf, so the Medium button narrows less. Games from 3 to 4 that were heavy are medium now, and a member's earlier rating of 3 (before D55) reads as medium.
**Revisit if:** the Medium button stops being useful on real shelves; a fourth level is the next step.

## D57. Typed-in and Wikidata games can be merged into BGG games (2026-11-09)

Replaces "switching to live later doesn't migrate manual games" (TECH.md "Public-sources mode"). Once BGG is on, the add page lists a member's games that have no BGG id (typed in, or from Wikidata without one) and offers "Find them on BoardGameGeek": each title goes through the normal BGG search, one game per request at BGG's pace, the likeliest match is shown with its box and year, and only exact titles come ticked. Each ticked game is merged into the BGG game: copies, wishes, links, bring lists and plays move across, group corrections are dropped (BGG games are never corrected), and the typed-in row is deleted. Where someone already has the BGG game, their typed-in copy, wish or bring-list entry is the one dropped. Carlo chose this on 2026-11-09 over removing and re-adding games one by one, after his own instance went live with 63 typed-in games and the hydrate loop, which needs a BGG id, never reached them.
**Why:** every hoster who follows SELF_HOSTING.md launches without a token and adds one later, so every instance that switches has this gap.
**Trade-offs accepted:** the game is shared (D54), so merging moves other members' copies of it too, the same reach a correction has. A duplicate copy's note and loan go with the typed-in row. Matching costs two BGG requests per game (search, then details for the top five), about four seconds each at the instance pace.
**Revisit if:** members merge into the wrong game often; an undo would need the typed-in row kept instead of deleted.

## D58. Ask BGG less: a week-long search cache, a slower lane for bulk work, and a count (2026-11-09)

Adds to D23's instance-wide pacing. Carlo, 2026-11-09: "i want the app to stay on their good side." Three changes, none of which slows a search a member waits on:
- **Search cache.** A BGG search's ranked top 20 hits are kept for 7 days in `bgg_search_cache`, keyed by the normalized query, so the same words from anyone on the instance ask BGG once. Empty results are kept too; failed searches aren't. The add page also waits 600 ms after typing stops instead of 400, so fewer half-typed words reach BGG.
- **Bulk lane.** Imports, loading details and Find on BoardGameGeek take a slot only after the instance has made no request for 5 seconds (BGG's older wiki said five seconds sufficed), or `BGG_MIN_INTERVAL_MS` if that's longer, and never book one ahead. Searches keep the 2-second interval and never queue behind bulk work.
- **Count.** Every request sent to BGG, and every throttled answer, is counted per UTC day in `bgg_daily` and shown on `/admin` (today, the last 7 days, throttled in 7 days), so a host sees what the instance asks of BGG and knows when to raise `BGG_MIN_INTERVAL_MS`.
**Why:** each instance has its own token, and BGG judges each by its traffic. Repeated searches were the steady source of it; bulk work was the burst.
**Trade-offs accepted:** bulk work takes two to three times longer: a 1,000-game import loads details in about four minutes instead of under two, and Find on BoardGameGeek takes about ten seconds a game. A game added to BGG this week may not appear for a search someone ran before it existed, for up to a week. Migration 0012.
**Revisit if:** BGG publishes limits, or `/admin` shows throttling; the ranks-file index (TECH.md) is the next step, removing most searches.

## D59. Stay inside the free plan's CPU time: fewer requests, less work per request (2026-11-09)

Carlo's instance started answering Cloudflare error 1102 ("Worker exceeded resource limits") on 2026-11-09, the day it imported, matched and browsed a few hundred games. A five-minute log of 91 requests with their CPU time showed nothing running away: ordinary pages cost 4 to 48ms of CPU against the free plan's 10ms, a full load of the shelf 37 to 44ms, and Cloudflare stopped 6 of them, not always the most expensive (a 48ms request passed, a 10ms one didn't). So the limit is applied loosely and by volume, and the app was living on that looseness. Carlo chose to fix the code rather than pay for Workers Paid. Changes:
- **Preload on tap, not hover** (`app.html`). Moving the mouse across the shelf sent a page-data request per box: 32 of the 91 requests, none of them pages anyone opened.
- **The shelf isn't rendered on the server** (`/g/[groupId]/+page.ts`, `ssr = false`). It draws itself from the catalog endpoint anyway and has no forms. Other group pages keep server rendering, because several post forms without JavaScript enhancement, whose errors only show when the server renders the page.
- **Icons in `static/`.** Browsers asked the app for `/favicon.ico` and `/apple-touch-icon*.png` by convention and got a rendered 404 page at 32 to 56ms each. Real files in `static/` are served by Pages without running the app, and a `<link rel="apple-touch-icon">` stops iPhones guessing other names.
- **One query for the access check.** `readGroup` in `authz.ts` reads the group, the caller's role, the join code, the theme and their PIN date in one statement, where every group request made two and the group layout five; `last_seen_at` is written only when over an hour old instead of an UPDATE on every request.
**Why:** PRD and TECH promise that a group runs on the free tier; each hoster gets the same 10ms.
**Trade-offs accepted:** a game page opens a moment later on a mouse (its data loads on press, not on hover). Opening the shelf by its link shows the bar and an empty shelf for an instant before the games draw. "Last active" on the Group tab is accurate to the hour, as it already was.
**Revisit if:** a log of CPU times after deploying still shows stopped requests. Next candidates: batching the group layout's remaining queries (members, nights, groups, pending details) into one `db.batch`, and reading BGG's XML replies with less work.

## D60. Batch a request's reads into one round trip (2026-11-09)

Follows D59. After 0.3.4, a five-minute log on Carlo's instance had no request stopped, but each one still cost 11 to 24ms of CPU (a game page), 11 to 18ms (the shelf's catalog) and about 10ms (the group layout), against about 10ms allowed; the cost tracked how many database calls a request made, up to 16 for a game page. D1 runs a `batch()` as one call. `readAll(db, { name: read, … })` in `db.ts` takes named reads (`rowsOf`, `rowOf`, `mapRead`, `known` for a value needing no query) and runs them in one batch; the loaders that pages share have a read form next to their usual function (`membersRead`, `correctionsRead`, `nightReads` with `assembleNights`, `myGroupsRead`, `pendingDetailsRead`, `playsRead`). The access check's one query (`readGroup`) also brings the group's `nights_by` and `catalog_version`. Result: a game page is two calls (access, then one batch, its visibility check included and nothing used unless it passes), the group layout two or three, the catalog two (one when unchanged), and data requests skip the hook's group-theme query, which only HTML needs. The node:sqlite and libSQL adapters now return rows for SELECTs in a batch, as D1 does.
**Why:** the free plan's CPU time per request (D59); fewer calls is the change that applies to every page.
**Trade-offs accepted:** a read batched with others runs even when an earlier one (the visibility check) means it won't be used; a few wasted reads cost less than another round trip. Loaders keep their old function as a wrapper, so other callers are unchanged.
**Revisit if:** a log after deploying still shows stopped requests; then full page loads (`/me` was 39ms) and the BGG XML parsing are next.

## D61. Member profiles show only what the group already sees (2026-11-09)

Planned, not built (STATUS item 34). Carlo's idea, 2026-11-09, checked against the privacy promises: PRODUCT.md principle 4 ("people's data is kept to a display name"), the PRD's "Access and privacy" ("no email addresses or other contact details"; BGG usernames "not stored") and `/privacy`'s list of what's stored. A profile is a page per member, inside a group, built from data that group can already see: their colour and display name, when they joined it, their shelf and wishlist (a shelf already shows in every group its owner is in), and this group's plays, wins and game nights with them in it.
**Why:** it needs no new personal data, so none of the promises or the privacy page change.
**Trade-offs accepted:** nothing a member writes about themselves. Ruled out: contact details of any kind (a headline promise), photos or image links (an upload is new personal data and a link tells another server who viewed it; initials or a colour stand in), a stored BGG username (the PRD says it's not stored), and a bio, pronouns or favourite games (more than a display name; possible later, but only as a deliberate change to the promise, with the privacy page, deletion and "Your data" covering it).
**Revisit if:** members ask to say something about themselves; that's a new decision, not an extension of this one. Whatever the page shows, it never reveals a member's other groups, or plays and nights from them.
**Built (2026-11-09).** Carlo's picks: the record leads; names link from the Group tab, a game's page, the leaderboard, play rows and a night's page; hearts show (D63 came after this entry and made them group-visible), but only for games on this group's shelf. The page reads someone against the viewer ("You and Bram", locked from three rounds of sketches on Carlo's steer), and their wishlist shows only as games nobody in the group has, as on the Wanted tab (Carlo: "wanted is for the games nobody in the group has"). Your own name in the top bar opens a menu with your profile and your account (his A, over the name going straight to the profile). Your own profile adds figures only you see, under an "Only you see this" tag: plays and nights a month, win rate by table size, who you play with with ahead and behind, how much of your shelf gets played, hearted but not played, and your Play soon list (D64 keeps it off anyone else's page). They're worked out from this group's plays when the page loads; nothing is stored. Someone else's page shows none of them: "17 of Bram's games never played here" reads as a verdict on his shelf. Nothing anywhere counts nights someone said they'd go to and didn't.

## D62. Complexity uses BGG's five vote labels, rounded (2026-11-09)

Replaces D56 (and D15 before it). Complexity has five levels, the labels BGG offers its voters: Light, Medium light, Medium, Medium heavy and Heavy. A weight takes the label of the vote it rounds to: Light under 1.5, Medium light from 1.5 to under 2.5, Medium to under 3.5, Medium heavy to under 4.5, and Heavy from 4.5. A member's level for a game without BGG details is stored as that vote, 1 to 5, so it reads back as the same level and sorts with BGG's weights; migration 0013 moves existing ratings (1.5 to 1, 4.5 to 5, 3 unchanged) and never touches BGG's own weights. Fillers keep their own line, under 2 or unknown (`FILLER_MAX_WEIGHT`), so short games such as Hanabi still count. Carlo chose this on 2026-11-09 over splitting each of D56's three levels in two (Light under 1.5, Medium light to 2, Medium 2 to 3, Medium heavy 3 to 4, Heavy from 4).
**Why:** three levels hardly narrowed a real shelf: on Carlo's instance, 72 of 144 base games were Light and 70 Medium. Five split party and filler games (48 under 1.5) from gateway games, and with BGG's own labels the level beside "2.31 / 5" on a game page says what BGG's voters would call it.
**Trade-offs accepted:** Heavy starts at 4.5, so it's empty on many shelves (Carlo's has none) and a 4.3 game is Medium heavy, as BGG's scale calls it. The shelf's filter row is longer, which phones already scroll sideways. Old filter links keep working, with `light`, `medium` and `heavy` now naming the narrower levels.
**Revisit if:** the five chips crowd the desktop strip once more filters join it. A two-ended range in place of the chips was dropped (Carlo, 2026-11-12): neighbouring chips already filter a span.

## D63. Favourites: a heart the group sees (2026-11-09)

A member can heart any game on the group's shelf: a favourite, yes or no, not a score. It belongs to the person, like the wishlist (`favourites`, migration 0014), so it shows in every group they're in, and the group sees it: on the game page ("Favourite of Ada, Bram"), as a shelf filter (anyone's, or mine) and as the "Most loved" sort, from `favouredBy` in the group's catalog. Play tonight weights the favourites of the people who are there, and a night's suggestions those of the people going: a favourite counts like "recommended", twice as likely, each more fan adds as much again, held with Play soon to four times (`interestWeight` in `pick.ts`). Carlo chose these on 2026-11-09: called "Favourite" with a heart, seen by the group, weighted by who's there, and no heart on the cubes. Importing BGG ratings is held for later.
**Why:** the picker should lean towards what the people at the table enjoy, and the group should see what its members love. The PRD's "Ratings and reviews" stay out: a heart says nothing about how good a game is.
**Trade-offs accepted:** favourites are as visible as the wishlist, which the privacy page now says. The cubes don't show them, so a favourite is found through the filter, the sort or the game page.
**Revisit if:** people want to import BGG ratings (it reads another field of their BGG data and needs a cutoff), or a heart on the cubes.

## D64. Play soon: your list, never pressure on owners (2026-11-09)

A member can mark a game they'd like to try, or get to the table again soon (`play_soon`, migration 0014), the meaning said wherever the mark shows. Carlo's rule: it must never pressure owners to bring their games. So it isn't shown to the group as a list. It leans Play tonight when its person is marked as here, a little more than a favourite, and the table says whose it is ("Ada would like to play this soon"), since the game is already there; the browser asks `/api/g/<group>/play-soon` for the marks of the people here only. On a night's page, an owner going sees "Someone going would like to play this" on their own games that someone going marked, never who or how many, and everyone sees their own marks as "On your Play soon list"; the night's suggestions lean the same way. Carlo chose this (his B of three: only you; you plus that anonymous hint; the group with names) on 2026-11-09. At most 5 per person, which also limits the hints anyone puts in front of owners. A mark clears at the first of a logged play with its person in it, the day after a night they were going to with the game on its bring list (not stayed home), or 8 weeks after it was marked; plays aren't always logged, so a play can't be the only way out. It's worked out when read (`activeMark` in `interest.ts`), as Pages has no cron, and marking again restarts the 8 weeks.
**Why:** people want to get a game played without asking its owner outright; a named request on a night's page would be exactly that pressure.
**Trade-offs accepted:** anyone who sets who's here in Play tonight can see whose marks a game has, and with one other person going, "someone going" is easy to guess. Clearing after a night where the game didn't get played means marking it again. The game page shows the end date only to its person.
**Revisit if:** owners feel nudged anyway, or people want their list shown to the group.
**Changed by D65:** a night counts only if planned on or before its date; the reads stay within the group; the cap is checked inside the insert.
**Changed 2026-11-20 (Carlo: "fix the leak"):** a night's page sent every member the games anyone going had marked, though it showed the hint only on the viewer's own copies; with two people going that named a person. It now gets only the viewer's own marks and, when the viewer is going, other people's marks on the viewer's own games. The night's suggestions lean towards those alone, no longer towards marks on other people's games.
**Changed by D83:** the group now sees how many members marked each game on its shelf, on the Wanted tab, still never who.

## D65. Fixes from the 2026-11-09 audit (2026-11-09)

Carlo asked for an audit putting performance, efficiency and security first, then "work from high to low severity". Three reviews (security, server and database cost, browser performance) measured against a database at the planned scale (TECH.md "Scale and budget": 4,000 copies in one group, about 2,900 plays, 500 nights). Two fixes changed behaviour and were his call; the rest follow existing decisions.
- **Invite links carry a key** (Carlo chose it over a known-device cookie or leaving it, 2026-11-09). Anyone could fill the instance's ceiling of 100 wrong codes an hour (D34) from a few addresses, and the front door refused even the right code, so after D47 put coming back in behind the same door, every signed-out member was locked out for the hour. Each group now has a `link_key`, 20 hex characters (80 bits), replaced with the code; the invite link is `/join/<code>-<key>`, and a link with the right key opens the door without counting a try. A typed code, or a link with a wrong key, counts as before. Links shared before this keep working, under the ceiling. Wrong PINs are now counted per group (`pin_fail_group`, 200 an hour) instead of across the instance, so one group's code can't lock every other group out of PIN sign-in.
- **A merge only goes into an entry that's in this group alone** (Carlo chose refusing over moving only the group's rows, 2026-11-09). D48 checked that the old entry was in this group only, not the one it merges into, so an admin could put a typed-in game on the shelf of a member who is also in another group, where it showed. The Group tab's merge list leaves such entries out and says so when none is left.
- **Play soon** (D64): a night counts towards clearing a mark only if it was planned on or before its own date, so nobody can clear someone's mark by making up a night afterwards; the cap of 5 is checked inside the INSERT; Play tonight's and the night page's reads return only games on the group's shelf, and the night page's only members of the group; and the check that a mark still counts starts from the game's plays (`plays_game`) instead of reading every play its person was ever in (43,000 rows for one Play tonight request at scale, now under 400).
- **Missing indexes** (migration 0015): `night_people(night_id)` (every group layout, night and plays page scanned the table: about 6,200 rows a read), `plays(group_id, game_id, played_on)` (a game's plays) and a partial `copies(lent_to_user_id)` (Your account's borrowed list). A `game_bases` table, kept in step with `games.base_bgg_ids` by triggers whichever code writes it, finds a game's expansions by index; the game page read 8,800 rows for them. A game page now reads about 300 rows where it read about 15,000.
- **The catalog's JSON is kept per version** in the server's memory (up to 20 groups), since it's the same for everyone who may see the group: the first member to open the shelf after a change builds it, which costs about 10ms of CPU at scale, and everyone else in that isolate gets it for nothing. Games and copies are read apart, which halves what a build turns into objects.
- **Fewer database calls**: a GET request's loads share one access check (`readGroup` keyed by the request's `locals`; a POST always reads afresh), and the night page, Group tab, plays page, account page, home page, Add page and bringing a game to a night each read in one batch (D60).
- **In the browser**: the catalog is raw state on the shelf, Play tonight and a night's page (deep state made each of its thousands of games and copies a tracked proxy: a keystroke on the shelf took 8.2ms on a desktop and about four times that on a phone; now about 1.5ms); the shelf sorts once per catalog and sort order and then filters, normalizes the search once per pass, and counts what it hides in one pass; Play tonight and a night's page start from the catalog the tab already has, and an unchanged catalog isn't parsed again.
- **Smaller**: responses say `X-Content-Type-Options: nosniff`, refuse framing (`X-Frame-Options` and `frame-ancestors`) and limit `form-action` and `base-uri` to the site; `returnTo` refuses control characters and anything that resolves off the site; signing in deletes the person's expired sessions; importing confirms 500 games per two statements instead of 50 per hundred.
**Why:** each request has about 10ms of CPU on the free plan (D59), the daily read budget is 5 million rows, and the lockout let anyone shut members out of their own groups.
**Trade-offs accepted:** invite links are longer (about 26 characters after `/join/`). Typed codes stay under the instance ceiling, so during a flood someone typing a code waits, while the link still works. A member in two groups can no longer be the target of a merge; they get back in with their PIN or a sign-in code. A member's catalog cache lives in each server instance, so a version change still costs one build per instance. No full content security policy yet: a script policy would block whatever a host's platform injects (an analytics beacon, for one) and needs checking on a live instance first.
**Revisit if:** a host wants a strict script policy, or the per-group PIN ceiling turns out too loose for an instance with many groups.

## D66. A member can hide their games from one group (2026-11-09)

Settles PRD open question 1 and D07's "revisit if someone needs a collection hidden from one of their groups". Carlo asked for "ability to hide games per group" and took every default of the scope on 2026-11-09: the copy's owner hides it, nobody else; a per-group "Hide new games here" switch with a pick list; joining a group with games already on your shelf can keep them all hidden there; nobody else sees that anything is hidden, not even a count; a hidden copy isn't lent or brought to a night from that group. Migration 0016 adds `hidden_copies` (group, person, game) and `memberships.hide_new`, triggers that keep the rows in step with copies and memberships (a new copy starts hidden where its owner's switch is on; a removed, merged or moved copy and a left group take or carry their rows), and the view `group_copies`, which is now what every query about a group's shelf reads: the catalog, the game page, counts, Play tonight's and the night page's Play soon reads, favourites, plays, nights, Wanted and pasted lists. A hidden copy is gone from that group for everyone, its owner included, so the shared catalog and its per-version cache (D65) are unchanged; only its owner can still open the game's page there, to show it again. Managed from the game page ("Hide from Office" / "Show in Office") and a "Your games in Office" panel on Add games, which lists what's hidden and holds the switch; turning it on opens a checklist of your shelf with what shows ticked. The one-tap "Join as Ada" offers "Keep my games hidden here for now" when you already have games, and goes on to Add games. History stays: plays and nights that had the game keep it, and its page opens through them.
**Why:** a person's shelf showed in every group they're in, so a work group saw a whole private collection. Per game alone would make every later import show up there until hidden one by one; the switch flips the default for one group.
**Trade-offs accepted:** the owner doesn't see their hidden games on that group's shelf either (the shelf stays one shared payload); they find them on Add games. Joining with games and without the option shows them all until hidden. A hidden copy lent before it was hidden still shows as lent on the borrower's account page.
**Revisit if:** people want admins to hide games from the group's shelf (open question 2), or want a hidden game marked on their own view of the shelf.
**Changed by D82:** checked per game, SQLite plans `group_copies` from the group's members and probes every member's copies, so `shelf.ts` asks the same question from the game's copies; the one sanctioned join of copies to memberships, with a test that it agrees with the view.

## D67. Who came to a game night, and plays on a past night (2026-11-10)

Carlo's asks (STATUS items 42 and 43): "be able to assign a play log to a past game night instead of just a date", and "look back on a game night and record who actually attended from those who said they'd go". Built: once a night's date has gone by, its page opens with "How it went": who came, what got played and who won, and what was brought but not played (his "a" of three extras), and "Copy for the chat" copies that recap instead of the plan. Who came starts as who said they'd go, so a night where everyone turned up needs nothing. Anyone in a play logged on the night came, automatically, and can't be marked otherwise while the play is there (Carlo: "yes that makes sense"). You say whether you came; co-admins and the owner can for anyone, add a guest who came, and confirm the list as it stands with "That's right" (Carlo: "self and co-admins", so the night's planner can't as such). It's stored as `night_people.came`, empty until someone checks (migration 0017), so the answer given beforehand stays as it was. Once checked it replaces the going list in the plays page's "· 5 went", profiles' night counts, Play soon's clearing after a night (D64) and a `came` column in the nights export. In the log form a play is at the game night held on its day: "At Café, that day's game night", ticked to start with and untickable, with a choice when a day had two (Carlo's B over chips for nights in the date row), so an old play can be put on a night or taken off one, and a play on a night must be on its date.
**Why:** going lists and real tables differ; the record should say who was there, and plays already say most of it.
**Trade-offs accepted:** the panel turns into "How it went" from the day after the night, not on the night itself, where the going list is still who's here for Play tonight; the server takes marks from the night's date on. Migration 0017 also corrects plays saved before this on the wrong day: one logged from a past night's page took that day's date and now takes the night's; one logged from a game page on a night's date and moved to an earlier day kept the night and now leaves it. Nothing anywhere counts the nights someone said they'd go to and didn't, which would read as a flake score; a past night's page shows its own list only.
**Revisit if:** people want to check who came on the night itself, or planners want to mark others too.

## D68. Moving a group: who imported entries merge into, and BGG games on an instance with BGG off (2026-11-10)

Planned, not built (STATUS item 46, low priority). Two rules for starting a group from another instance's group file.
- **An imported entry may merge into a member who's in other groups too.** An exception to D65, which Carlo left to Claude ("up to you, your recommendation") and then agreed ("sounds good"). D65 refuses merging into someone in other groups because a merge carries the old entry's games, wishlist and favourites onto that person's shelf, where every group they're in sees them. An imported entry carries none of that: the group file holds no one's shelf, wishlist, favourites or Play soon, only this group's plays, nights and links. So the exception covers only an entry that came in with a group file, that nobody has ever signed in to, and that owns nothing outside this group's plays, nights and links; the merge then moves only this group's history. It goes through the same confirmation as guest plays (D37): every play and night that moves, listed, before "Merge".
- **With BGG off, a BGG game comes in as a BGG game waiting for details** (Claude's suggestion; Carlo: "whatever does not run afoul of BGG's rules is ok with me"). Checked against TECH.md "Access and terms": the title is shown as given and credited, the receiving instance makes no API call for it, and the group file is a download for the group's owner like the CSV exports, not a service for other applications. its BGG id and name, marked as from BGG with no details loaded, like a game from a collection import whose details are still to come. The footer then credits BGG, which is true, as D30 asks of an instance holding BGG data; if the hoster turns BGG on later, the details load through the instance's own token and pacer. Turning them into typed-in games would hide where the names came from, and leaving them out would orphan their plays.
**Why:** a group's history should be able to follow it to another host, without a merge reaching into other groups or anything claiming BGG's data as the group's own.
**Revisit if:** group files start carrying personal lists, which would bring D65's reasoning back, or BGG's terms change on storing data an instance didn't fetch itself.

## D69. Member colours: stored at joining, three rounds, and told apart on a profile (2026-11-10)

Carlo asked what a profile looks like when you and the person share a colour, then chose all three fixes ("1, 2, 3"). Colours were worked out from the current members' join order on every read, eight solid then eight striped, so member 17 looked exactly like member 1, and when someone left, everyone who joined after them moved down a colour.
- **Stored when someone joins** (`memberships.color_index`, migration 0019). A trigger gives a new membership the lowest index nobody in the group holds, so a leaver's colour goes to the next person to join and nobody else's moves. The migration fills existing members from join order, ties by id, which is the colour they had, so nothing changes on the upgrade. A merge (D48) keeps the earlier membership's colour with its join date.
- **A third round, dotted**: dots in the stripe's darker shade on a 5px grid. Twenty-four members look different before a look repeats. Members 17 to 24 of a big group change from a repeat of 1 to 8 to their dotted colour, and 25 and up shift with the new cycle.
- **"You and Bram" tells you apart.** When the two of you look the same, the other person's side of that panel (the heading square, their win count's square and their part of the bar) takes their hue in the next pattern (`colorBeside`). Everywhere else, their header square and play rows included, they keep their own colour, since other people appear there too.
**Why:** a person's colour is how the shelf says whose a game is (the Owner Edge Rule); it should stay put, and groups up to the planned 50 members should rarely repeat.
**Trade-offs accepted:** past 24 members at once, looks repeat on the shelf; no unique index on colours, so a merge can briefly hold two rows with one colour inside its batch.
**Revisit if:** groups regularly pass 24 members at once, or people ask to pick their colour, which the Owner Edge Rule rules out today.

## D70. Fixes from the 2026-11-10 audit (2026-11-10)

Before 0.5.0, three reviews of everything since v0.4.1 (security and privacy; server and database cost on an invented database at the planned scale: 50 members, 1,500 games, 2,900 plays, 504 nights; browser performance), their findings checked against the code before acting. Nothing leaked across groups, exposed hidden copies or anyone's Play soon. Carlo's picks: 1a, 2a, 3a and 4b of the choices below.
- **A night that's over keeps its lists.** Who came falls back to who said they'd go, and the going, guest, bring and stayed-home actions didn't check the date, so after a night a planner could change who came, anyone could add a guest who "came" or undo a co-admin's mark, and unticking "stayed home" cleared other people's Play soon marks (D64's clearing rule, older than this release). Once the night is over everywhere (6 a.m. the next morning in UTC-12) those actions refuse, as the page already hid them; `unbring` stays open. Who came can be checked from the night's date in UTC+14, 14 hours ahead, not 30.
- **A night's plays move with its date** (Carlo's 1a, over taking them off the night or refusing the change). They were played at the night, and a play on a night is on its date (D67); a night with plays can't move past today.
- **The log form offers the last 90 days of nights** (Carlo's 2a, over every night uncapped), plus the edited play's own night and the page's night. Its list stopped at the newest 500, so editing a play on an older night saved it off its night, and each game page read 1,000 rows for it.
- **Slim reads for plays** (Carlo's 3a for the plays page). Standings, "· 5 went" and a profile's figures read who finished where only (`playOutcomesRead`); the full read is limited to what's listed. A profile's copies are read from its games outward, its nights from `night_people` only (Carlo's 4b), and its shelves send only what a cube draws, 60 more a press. A heavy player's profile went from about 74,000 rows read and 12ms of Worker JavaScript to about 43,000 and 7ms; the night page from 4,777 rows to 963; a game page from 1,372 to 455; "All time" on the plays page from 54,224 rows and 16.5ms to 43,557 and 10.3ms, still at the free plan's edge at full scale until item 45 pages it.
- **Smaller fixes.** A night's plays read uses `plays_night`; the profile page is keyed on the member, so "Show all" doesn't carry over; a play list mounts its edit dialog only when used (Carlo's 4b; the plays page held one per list); the striped and dotted colours' shades are written out instead of `color-mix()`, which Safari before 16.2 and Chrome before 111 can't read.
**Why:** who came and Play soon's clearing are only as trustworthy as the lists they read, and the planned scale is the size the free plan has to carry.
- **The plays page a page at a time, and its leaderboard in SQL** (Carlo, after the fixes above: "maybe we should work on that all time fix first then"; STATUS item 45's first two parts). A page is the newest 100 plays (25 since D88) widened to whole days, with the nights of those dates and "Show older" (`?before=`), which also fixes older nights saying "No plays logged" past the 100th play. The leaderboard is counted in SQL per member (`standingsRead`), held by the tests to the rules in `standings()`. "All time" went from 10.3ms of Worker JavaScript to 0.6ms, at the cost of reading more rows (43,557 to 59,191; grouping per play first read less than window functions, 64,427); a heavy player's profile counts its year's standings the same way.
**Trade-offs accepted:** a night's list can't be corrected after it's over except through who came; a play on a night older than 90 days is logged from that night's page; the leaderboard reads more rows to spend less CPU, since the CPU limit fails a request and the read allowance is a daily total.
**Revisit if:** people need to fix a past night's bring list, or the daily read allowance starts running short on a big group.

## D71. Play rules, fillers, the shelf's stale window and seven instance values made settings (2026-11-10)

Carlo asked for the leaderboard values (podium points, the co-op point, whether co-op wins count) to be configurable, and for other hardcoded values worth configuring to be listed for him first. From that list he took the defaults offered: the play rules live per group, beside the podium points, with the instance setting what groups start with; instance values are more variables in the existing config (`wrangler.jsonc` or the environment), not a new file; and six values move. When he asked why the four "maybe" values stayed fixed, he had them made settings too ("all should be configurable").
- **Per group** (migration 0020): what a co-op win scores each player (0 to 100, default 1) and whether it counts as a win (default yes), set on the plays page by the same people as the points (`set_points`), while the plays export's `won` column keeps saying yes for a co-op win, since it records how the play went; what Play tonight calls a filler (5 to 240 minutes, default 30; a complexity it stays under, 1 to 5, default 2), set on the Group tab by the same people as the name and theme (`rename`); and how far back the shelf's "Not played lately" looks (7 to 730 days, default 90), set there too.
- **Per instance:** `DEFAULT_POINTS` (3,2,1), the podium points of every group that hasn't set its own; `OWNER_AWAY_DAYS` (60), before a co-admin may archive, restore or take over (D50, D51); `SESSION_DAYS` (400, at most 400 since browsers cap cookies there), how long a device stays signed in after it was last used; `PLAY_SOON_DAYS` (56) and `PLAY_SOON_MAX` (5), a Play soon mark's life and a person's list (instance-wide since a person's list spans their groups, D64); `HERE_RESET_HOURS` (12), when who's here and kept games reset on a device (D36); `ADMIN_SESSION_HOURS` (12).
**Why:** groups differ in how they play, so the play rules are the group's, like the podium points already were; hosts differ in how long they let a device or an absent owner hold on. One config mechanism keeps SELF_HOSTING.md to one place, and every hosting target reads it already.
**Left out, with Carlo:** last place never scoring, games per pull, rate limits, code and PIN lengths, BGG timings, the player-count caps and the size limits that keep requests inside D1's limits stay fixed.
**Trade-offs accepted:** `DEFAULT_POINTS` applies to groups that never set points, so changing it rescores them; a session made under a longer `SESSION_DAYS` is pulled in only when next used, so a device not used since keeps its old expiry until then. Shortening `PLAY_SOON_DAYS` ends older marks at once, but lowering `PLAY_SOON_MAX` doesn't trim marks people already have: someone keeps up to the old number of hints until their marks run out, within `PLAY_SOON_DAYS` (Carlo's 1b after the audit, over trimming the reads). A shorter `ADMIN_SESSION_HOURS` signs out an admin cookie made under a longer one, give or take a minute for clocks that differ.
**From the audit (Carlo's defaults):** the settings are required parameters in server code (sessions, owner away, admin sign-in, Play soon), so a call site that forgets one fails the type check instead of using the default; Play soon's cutoff is bound like every other value (`playSoonSince`); whole numbers from forms and settings go through one `wholeNumberIn()` (`src/lib/numbers.ts`).
**Revisit if:** a group wants last place to score.

## D72. Link previews draw the instance's picture without text, or use its logo (2026-11-11)

STATUS item 26: a standard home page, a group's link, the demo and the sign-in page carry Open Graph and Twitter card tags. The plan was one 1200×630 picture per instance showing its name, theme and logo. Drawing text or a hoster's logo into a PNG on Workers needs an image renderer (resvg-wasm and a font, about 2.5 MB in the server bundle), and one render could run past the free plan's 10 ms of CPU. Carlo saw three mockups and picked the second:
- **The drawn picture.** `/preview.png` draws the cube mark large on the instance theme's page colour, with its ink and an accent rule (a preset's light palette, or the custom theme's colours), as an 8-bit palette PNG with smoothed edges, about 3 KB, in under 5 ms of JavaScript plus the runtime's own deflate; each isolate keeps the one it drew. Its address carries the colours, so a theme change is a new picture past the chat apps' caches. No text: the instance's and group's names are in the card's title.
- **The logo when there is one.** An instance with a logo (set on /admin) uses it as the card's picture, as a small square beside the text (`twitter:card` `summary`), since a logo is the hoster's own and is rarely 1200×630.
- **What each card says.** A group's link names the group, as its page does for anyone with the code, and never its members. A game night's link, like any group page, reaches a crawler signed out and lands on sign-in, so its card is sign-in's. A group's shelf isn't rendered on the server (D59) and answers a crawler with a bare page instead of sending it to sign-in, so the server hook adds sign-in's card to it, the same for any group id; the demo's pages get the demo's card the same way.
- **On a `SEARCH_ENGINES=block` instance** (Carlo's 1a, over leaving `block` as it was): `robots.txt` lets the link preview crawlers of X, Facebook and Messenger, Discord, Slack, Telegram, WhatsApp and LinkedIn read `/join/`, `/signin` and `/preview.png`, and disallows everything else to them and to everyone else; `X-Robots-Tag: noindex` still goes on every response. X's crawler obeys `robots.txt`, so without this a blocked instance's join links had no card there.
**Why:** no new dependency and no CPU risk, and a hoster's branding still shows where they've set it.
**Trade-offs accepted:** the drawn picture says nothing on its own; a join page's HTML names the group's members for its front door, as it does for anyone with the code, and those crawlers now fetch it on a blocked instance too (the card shows only the group's name); a game night's or shelf's link stays disallowed to them, so it gets no card in an app whose crawler obeys `robots.txt`; a logo hosted somewhere slow or blocked leaves the card without a picture.
**Revisit if:** Workers gets a cheap way to set text in an image, hosters ask for their name in the picture, or night links on blocked instances need cards.

## D73. Expansions that change the player count widen their base game's (2026-11-11)

STATUS item 30, the plan Carlo agreed on 2026-11-09, as built. The catalog gives each expansion the ids of its base games on the group's shelf (from BGG's links, `game_bases`); typed-in expansions have no link and don't count.
- **The rule.** A base game fits n players by its own range, or by an expansion's (`src/lib/catalog/extensions.ts`). BGG lists some expansions as only the new counts (5–6) and some as the whole range (3–6); the base's range still holds either way, so the counts are the union, and a gap between them stays a gap. An end an expansion leaves at BGG's zero (unknown) is the base's; one with neither end is skipped. Best-at stays the base game's: expansions rarely have player-count votes.
- **Which expansions count.** On the shelf, the group's, and one lent outside the group only when lent-out games are shown. At Play tonight, one whose owner is here (the host's too at a member's home) or that's on tonight's list; with nobody ticked, any the group can borrow. Fillers, split tables, spreads, a big room and "Not for 6 players" all count them.
- **Every number stays BGG's and with its own game** (TECH.md "Access and terms"). The shelf keeps the base's own "3–4p" and flags the game "With expansion", the expansion named in the flag's tooltip and in the label a screen reader hears, since its name doesn't fit the cube's pill. Play tonight's row adds "With the 5-6 Player Extension (Bram's)", and the game page "Up to 6 with the 5-6 Player Extension (Bram's)", each naming the expansion and its owner. The expansion's name drops its base's title, with "the" before an add-on word (extension, expansion, pack and the like). (Since D74 the shelf and Play tonight also show the expansion's own count beside the game's, after a puzzle piece.)
**Why:** the shelf should find what the group can play at that size with what's in its boxes (Carlo, 2026-11-09), without changing BGG's figures.
**Trade-offs accepted:** the game page lists the group's expansions whoever has them, not only those available.
**Revisit if:** an expansion's count should show on the cube itself. (A night's suggestions count expansions since 0.7.0, STATUS item 55: the going members' and the bring list's.)

## D74. An expansion's own count shows beside its base game's, on the shelf and at Play tonight (2026-11-11)

After 0.6.0, Carlo found that an expansion's count showed only on the game page: the shelf's cubes and Play tonight's rows kept BGG's "3–4p", and Play tonight's "choose one yourself" list gave no hint at all (that last part was a gap). From rewritten screenshots he first picked a combined range, "🧩 3–6p" (1a), and the row naming the expansion whatever tonight's count (2). 1a was built, then replaced before release: asked whether it complied with BGG's terms, Claude's answer was that "3–6" is a number BGG gives for neither game, phones can't show the hover text that carried BGG's own, and Carlo's application promises "data shown unmodified". Carlo had the version below built instead, from a second mockup:
- **Both BGG figures, each with its own game.** Wherever the group has an expansion on hand that adds to a game's range (D73's rule for which count), the cube, the Spines row and Play tonight's choose lists show the game's range, then each such expansion's own range as BGG gives it after a puzzle piece: "3–4p · 🧩5–6". BGG lists some expansions as only the new counts (5–6) and some as the whole range (3–6); the caption shows whichever it gives, and an end BGG leaves at zero shows as unknown ("up to 8"). The title and the label a screen reader hears say "3–4 players; 5–6 with the 5-6 Player Extension". On a phone, a cube showing it drops its play time.
- **Play tonight's row** keeps the game's own range in its facts and adds a line for the expansions here that add to it, whatever tonight's count: "🧩 5–6 with the 5-6 Player Extension (Bram's)".
- The shelf's "With expansion" flag stays for a players filter that lets a game through that way; the game page keeps its "Up to 6 with…" line (D73).
**Why:** people see what the group can play at a glance, and every number shown is BGG's figure for the game beside it, as AGENTS.md's rule and Carlo's application ask.
**Trade-offs accepted:** captions differ by how BGG lists an expansion (5–6 or 3–6); a phone cube with the puzzle piece loses its play time; two expansions that both add show two counts ("🧩5–6, 1–4").
**Revisit if:** people misread the puzzle piece's count as the box's own, or BGG asks.

## D75. An owner can say how many their copy takes with their expansions (2026-11-11)

Carlo's Cosmic Encounter is 3–5 on BGG, and he has two expansions that each add a player: BGG lists each as 3–6, alone with the base game, so Box Populi stopped at 6 where his box takes 7. BGG doesn't say which expansions stack, so adding their extra players up would get Cosmic right and Catan wrong (its 5–6 Player Extension and Seafarers' 5–6 extension would make 8). Carlo saw the owner's count mocked up and took the defaults:
- **On the copy.** `copies.max_players_with` (migration 0021): "With your expansions, how many can play?" under the owner's name on the game page, more than the game's own most and at most 30, empty to go by BGG's. Only the most; solo expansions show through BGG's own counts (Carlo's 1a). The field is folded behind "Your expansions take more players?" unless a count is set or the group has an expansion of the game (his 2a). It's the owner's, so it shows in every group their copy does.
- **Counted like an expansion.** The catalog sends it on the copy (`maxWith`), and `expansionsOnHand` puts in an entry for it that takes the game to that number whenever its copy counts: on the shelf, a copy the group can borrow; at Play tonight, the owner here or the copy on tonight's list. The players filter, Play tonight's checks, tables and spreads take it with no change of their own.
- **Shown as the owner's.** It replaces the expansions' own counts after the puzzle piece: "3–5p · 🧩7", its hover "Up to 7 with Ada's expansions (Ada's count)"; Play tonight's line says the same; the game page keeps BGG's count and each expansion's line and adds "Up to 7 with Ada's expansions, by Ada's count" ("your" for the owner). With two owners' counts, the highest shows. It's the member's figure, said to be theirs, so no number BGG gives is changed (D74).
**Why:** only the owner knows which of their expansions stack, and it's their box.
**Trade-offs accepted:** expansions split between two owners stack only if one of them counts the other's in; a copy hidden from a group doesn't bring its count there; "Download your games" carries the count (since 0.7.0) but "Paste a list" doesn't read it back.
**Revisit if:** groups want a group-wide count, or owners want a fewest end too.

## D76. Installable on a home screen, opening to the last group (2026-11-11)

Carlo picked the PRD's installable app for 0.7.0 and took installable only (1a), the cube mark drawn for a home screen (2a), and opening to the last group rather than the home page (3b).
- **No service worker.** A manifest is enough for Chrome to install a site (it dropped the service worker requirement in version 108 on Android and 112 on desktop) and for Safari's Add to Home Screen to open it in its own window. The app needs a connection, as the site does, and keeps nothing on the device that could go stale after a deploy.
- **The icons** are the cube mark, drawn by `scripts/gen-icons.ts` into `static/` so Pages serves them without running the app (D59): 192 and 512 pixels on a clear ground, and a 512 one for launchers that cut icons to their own shape, the frame's ink to every edge and the four cubbies inside the circle every shape keeps. They're the same on every instance, as the favicon is; a hoster's logo doesn't replace them. The name under the icon is `INSTANCE_NAME`, and the bar around the app takes the page's colour in the theme showing.
- **Opening to the last group.** The manifest opens `/?start`. Every group page sets the `bp_group` cookie to its group; the home page given `start` goes on to that group if the viewer is still in it (or it's the demo), and otherwise shows their groups as usual. A cookie, not `memberships.last_seen_at`, which is written at most once an hour and is the person's, not the device's.
**Why:** the app is used on phones at game nights; opening straight onto the shelf saves the step through the home page for the many who are in one group.
**Trade-offs accepted:** on an iPhone, the home-screen app keeps its own cookies apart from Safari's (WebKit's design), so the first time it opens the person signs in there through their group's code and their PIN; someone without a PIN sets one in Safari first, since a sign-in link opens in Safari, not the app. With no connection the app shows the system's own error.
**Revisit if:** members want the shelf at a game night with no signal (option 1b: a service worker that keeps the last catalog), or hosters want their logo as the icon.


## D77. A game night's description, with pictures linked from elsewhere (2026-11-13)

Carlo asked for descriptions on game nights, with images "hosted externally and we just link and embed it", and took the four defaults offered: whoever can change the night writes it (1a), pictures in a field of their own rather than picked out of the text (2a), plain text with links rather than Markdown (3a), and "Copy for the chat" carrying it before the night (4a). He confirmed the pictures show on the page, not as links.
- **Text.** Up to 2,000 characters, stored as typed apart from tidying (line ends, control characters, characters that reverse text direction, runs of blank lines). Shown as paragraphs and line breaks, with http and https addresses as links, built from parts in `prose.ts`, so no `{@html}`.
- **Pictures.** Up to four https addresses, one per line. A field of their own, because an address doesn't say whether it's a picture until the browser fetches it: picking them out of the text would either send every link in the text to its server as an image request or miss the many image hosts whose addresses have no `.jpg`. Shown as `<img>` with `referrerpolicy="no-referrer"`, lazy; a failed one becomes a link. Nothing is downloaded, proxied or stored but the address, as with a hand-entered game's image (PRD "Not doing": no hosting images).
- **Who.** `change_night`: the planner, co-admins and the owner, the people who already set its name, date and place.
- **Where it's read.** Only on the night's own page (`nightAboutRead`), so the group layout's nights and the plays page's long lists of nights stay as small as before.
**Why:** a night's practical details (the doorbell, parking, a flyer) sit with the plan everyone opens, and the chat copy carries them to anyone who doesn't.
**Trade-offs accepted:** each picture's server sees the network address of everyone who opens the night's page, the reason D61 kept image links off profiles. Here the planner chooses to add one, the privacy page says so, and no referrer goes with the request. A picture can disappear or change if its host does. No Markdown, so no bold or lists.
**Revisit if:** members want formatting, a host asks for pictures stored on the instance (R2 or similar would be a new dependency and a privacy change), or descriptions belong in the nights CSV export. The group bundle (STATUS item 46) carries them with the rest of a night.

## D78. A group chat link, for members only (2026-11-13)

Carlo asked for a link the owner and co-admins set, "to things like a group chat, discord server, facebook group page", and asked where it should go. He saw a mockup of three places and took the defaults: all three (1a), one link (2a), named from its address (3a), and members only (4a).
- **The setting.** `groups.chat_url`, under Settings on the Group tab, for the owner and co-admins (`can('rename')`, as the other group settings). https only; a bare `discord.gg/abc` gets https added; no password in the address, up to 1,000 characters. An empty field removes it.
- **The name.** From the address (`chatLink` in `src/lib/group-chat.ts`): WhatsApp, Discord, Telegram, Signal, Messenger, a Facebook group or page, Meetup, Matrix, Slack, Google Groups, LINE and Instagram by their hosts, anything else by the site's name. Lucide has no brand logos, so it's text and a chat icon, with the host under the Group tab's button so people see where it goes.
- **Where.** A "Group chat" card under the invite card on the Group tab; "Open WhatsApp group" beside "Copy for the chat" on a night's page, since that button exists to paste the plan into the chat; and a note on the shelf, once per device, for a member who joined in the last 14 days (`CHAT_NUDGE_DAYS`), after the PIN note if both apply. Not in the top bar, which has no room for a fourth icon between 900 and 1099px.
- **Who sees it.** Members only (`chatForViewer`): not the front door, where anyone with the code would get the chat's invite and a WhatsApp invite lets whoever has it in; not demo visitors; not `/admin`.
**Why:** the chat is where a group already talks; Box Populi doesn't do chat or notifications (PRD "Not doing") and points to it instead.
**Trade-offs accepted:** one link, so a group with a chat and a separate events page picks one. The app doesn't check what's behind the address, so it's the setters' to keep right; an outside link that a co-admin sets is the same kind of thing as a game's links, which any member adds.
**Revisit if:** groups want a second link, or the link belongs in the group bundle (STATUS item 46), which carries group settings.

## D79. Probation for new members, and suspending a member (2026-11-13)

Carlo asked for "probation for new members, when enabled new members will have to be approved. while not approved, they are read-only, cannot view other profiles, but can add their game collection. also ability to suspend a member (as a step before removing or reinstating them)". A planning agent laid out nine choices; Carlo said probation is off by default and everything works as now unless a group turns it on, took the defaults on the rest except the fifth, and confirmed waiting members stay read-only at game nights (asked separately: no answering, no bringing).
1. **A waiting member's games go on the shelf at once.** Carlo's "can add their game collection", and the people deciding see what they'd bring. `group_copies` doesn't change.
2. **Waiting members change only their own shelf**: Add games, Paste a list, I own this, Remove, Hide, the owner's count (`requireRole(…, { ownShelf: true })`). Not plays, nights, loans, favourites, Play soon, the wishlist, links or game details (shared across groups, D54); no join code, invite link, chat link (D78) or exports.
3. **They open only their own profile**; other names read as plain text (`profileHref()`).
4. **Everyone in the group sees the waiting list**, above the members on the Group tab. The front door already shows members' names to anyone with the code (D47).
5. **Turning probation off lets everyone waiting in**, after a warning that names them or counts them and a button that says it ("Let Lena in and turn it off"); the server refuses without `letEveryoneIn` when anyone waits. (Carlo's change from the default, which left them waiting.)
6. **Suspended means read-only.** They can sign in, read, download the plays and leave; their games, plays, leaderboard places and nights stay. No changes through the group, their shelf included, and only their own profile.
7. **The banner says who suspended them and when, with an optional note** up to 200 characters, shown to them alone and dropped on reinstating.
8. **Suspending reaches whom removing does**: the owner anyone but themselves, a co-admin only members. A suspended co-admin keeps the role but `requireRole` refuses them. Someone waiting is let in or declined, not suspended.
9. **Words**: "Suspend…", "Reinstate", "Let in", "Decline…". The host's group suspension (D53) now says "suspended by the host" in its refusal and banner, so the two read apart.
- **Taking part.** Waiting and suspended members aren't offered as going, hosts, players, borrowers, or for a role or guest plays; the server checks each with `fullMember()`. What already happened keeps them: an edited play keeps its players, a night keeps its host and their earlier answers, and past nights and the leaderboard count them.
- **Merging** (D48): the merged entry is let in if either was, and suspended if either was.
**Why:** it lets a group check who's new before they see the members' pages, the invite link and the chat, without making every group wait, and lets the owner or a co-admin pause someone without removing them and their history.
**Trade-offs accepted:** goes against PRODUCT principle 2 ("Nothing between a friend and the group") for groups that turn it on. There are no notifications (PRD "Not doing"), so someone may wait until an owner or co-admin next opens the group; the front door asks them to say they've joined, and the owner and co-admins see a note on every page. Waiting members count toward `MAX_MEMBERS_PER_GROUP`, so a leaked code can fill a group with people to decline one at a time; a new code stops it. The note is the first text one member writes about another (PRODUCT principle 4); it's short, shown only to the person, and goes on reinstating.
**Revisit if:** groups want waiting members at nights (Carlo asked and chose no for now), an owner wants to be told someone's waiting, or a note needs to reach anyone else.

## D80. BGG details refresh after 30 days, from the shelf (2026-11-13)

Carlo asked for the 30-day refresh STATUS had planned, and whether 30 days was too short. It isn't: his BGG application promised "results cached and refreshed at most every 30 days", so 30 is the shortest interval allowed, and at 20 games a request it's about 11 requests a month for his instance (201 copies) and 75 for a group at the planned 1,500 games. He took the four defaults: 30 days for every game (1a, over 30 for the last two years' games and 90 for older ones), triggered by the shelf in the background (2a, over only a game's own page), covering games on a group's shelf, wishlists and night lists (3a, over every cached BGG game), with nothing new on screen (4a).
- **Trigger.** No cron on Pages Functions, and the free plan's CPU (D59) argues against doing it inside the shelf's own requests, so the shelf posts to `/api/bgg/refresh` after drawing, as the hydrate loop does, at most hourly from a device. One batch of 20 per request, one request per 10 minutes across the instance (`bgg_refresh` in `rate_events`), in the bulk lane (D58).
- **What changes.** BGG's own fields, through the same upsert as the first fetch. A game BGG no longer returns keeps its details and its date moves on.
- **SELF_HOSTING.md's sample application** said a game's details "are fetched once"; it now says they're refreshed at most every 30 days, which hosters applying from now on tell BGG.
**Why:** new releases' weight and "best at" votes settle over months, box art gets replaced, and BGG changes image addresses, which until now left a printed box in place of the cover for good.
**Trade-offs accepted:** a game only refreshes when someone opens a shelf with it, so a group nobody visits keeps old details (it's also nobody's problem). With many stale games, 20 refresh per 10 minutes, so a big shelf takes hours or days to catch up after its games turn 30 days old together. BGG's policy pages are still to be read in a browser (STATUS); a caching rule there would change this.
**Revisit if:** BGG publishes limits or a caching rule, `/admin` shows throttling, or the ranks-file index (TECH.md) changes how games are found.
**Changed by D82:** the endpoint asks only once `groups.next_refresh_at` has come, the moment the group's next game turns 30 days old, and takes the instance-wide limit before looking; the scope stays 3a.

## D81. Browser support: Baseline widely available, newer only with a small fallback (2026-11-13)

Carlo asked for a Modern Web Guidance audit of the frontend and took the defaults. Its `legacy-scan` (35 rules, about a fifth of the guidance) found the two hand-built progress bars, now native `<progress>`; a pass against the other guides found CopyButton announcing from the button itself, which it now does through the root layout's status region. Five more changes were weighed against what Safari supports and left out:
- **Modal scroll lock.** `html:has(dialog[open]) { overflow: hidden }` stays. The guide's replacement, `overscroll-behavior: contain` on the dialog and its backdrop, doesn't hold in Safari, so the page would scroll behind the phone sheet on iPhones.
- **`closedby="any"` on the modal.** Safari lacks it, so the pointer code that closes on a tap outside would stay as its fallback, and nothing gets shorter.
- **The group switcher and "You" menus as popovers.** They hang from the header with `position: absolute`; from the top layer they'd need anchor positioning, which isn't Baseline, so a polyfill (a dependency) or a second layout.
- **An exit animation for the modal.** It needs `overlay`, which only Chromium has, plus a JavaScript close path everywhere else.
- **`Temporal.PlainDate`** for dates shown from `YYYY-MM-DD`. Safari has no Temporal, the polyfill is about 15 KB, and building the date at noon already keeps the day from drifting.
**Why:** a group uses whatever phones its members have, and each of these traded something that works on an iPhone today for a few lines of newer code.
**Trade-offs accepted:** opening a modal on a desktop with classic scrollbars (Windows) shifts the page behind the backdrop by the scrollbar's width.
**Revisit if:** Safari ships `overscroll-behavior` on containers that don't scroll, `closedby` or Temporal, or anchor positioning becomes Baseline.

## D82. Fewer rows read at the planned scale (2026-11-19)

On 2026-11-19 a catalog query whose plan grew with the square of the shelf used up the Cloudflare account's 5 million free D1 reads, and both instances answered 500 until midnight UTC; 0.9.0 fixed that query. Carlo asked for an audit for anything else like it, then: "fix everything". Each page and endpoint was measured against a local database at the planned scale (50 members, 1,500 games, 4,000 copies, 2,900 plays, 500 nights) through D1's own `rows_read`, and an agent reviewed the SQL from the code. Before, a busy day for one group (50 views each of the plays page and profiles, 20 of the Group tab and Wanted, catalog rebuilds after changes) came to about 4.6 million rows; with the changes below and about 20 changes that day, about 1.4 million, most of it counting once after each change. Migration 0025.
- **The shelf from the game's side.** `onShelf` and `copyOnShelf` in `shelf.ts` replace `EXISTS (... group_copies ... gc.game_id = <column>)` in eleven places and the profile's copies (D66 changed): Wanted went from 17,392 rows to 1,754. The game page's owners of a base game's expansions followed on 2026-11-21 (`expansionOwnersRead` in `games.ts`), after `wrangler d1 insights` put it second by reads.
- **Counts kept until something changes.** `plays_cache` holds the leaderboard's counts per period and a member's play history for their profile, current while `groups.standings_version` stands; triggers on `plays`, `play_players` and `memberships` bump it, so no code path can forget. `catalog_cache` holds the built catalog per version and build, so another server instance reads one row instead of rebuilding (Pages runs many short-lived ones), with its game, copy and per-member counts for the home and join pages, `/admin` and the Group tab. The plays page went from 21,904 to 3,736 and a profile from about 31,000 to 6,000 or 7,000, after a first count of about 22,000 and 12,000 following a change.
- **The 30-day refresh asks only when it's due.** `groups.next_refresh_at` (D80 changed), and the limit before the search: the shelf's call read 19,400 rows on every open, now one until the group's next game turns 30 days old. Refreshing the instance's oldest games instead (3b) would have read 20 rows a call, but D80 chose 3a.
- **Partial indexes for the rare rows:** games waiting for BGG details (the count on every group page, 2.5 rows per copy the viewer owns, now about 10), BGG's games (the footer's credit check, a full scan on instances with BGG off), and guests' seats and bring-list entries (the Group tab's guest history now starts from them, reversing D65's order, and the tab went from 35,082 rows to about 1,000). They're named in `INDEXED BY`: SQLite without statistics ignored them otherwise.
- **Indexes for foreign keys** on `wishlist`, `game_links` and `hidden_copies` by `game_id`, which deleting a game scanned in full.
- **Fewer writes.** A Wikidata search writes a stored hit only when its details differ, where it rewrote every hit (about 40 rows a search).
- **Smaller ones.** Paste-list matching reads the group's corrections and shelf only for the games that matched (it still scans `games` once per 10 lines: an index of every alternate title would cost about 30 rows written per BGG game). A home-screen start redirects before counting the cards. The catalog's ETag is compared without a `W/` prefix, which Cloudflare can add when it compresses.
**Why:** each instance runs on its owner's free plan, where the reads are the limit people hit first, and a page that cost 20,000 to 35,000 rows left room for only a couple of hundred views a day.
**Trade-offs accepted:** the home and join pages and `/admin` show the last counts kept, which can trail a change until someone opens the shelf. A game that joins a group with details older than its `next_refresh_at` waits until then. The caches add a write per change per view, and a second definition of a group's shelf sits next to the view, held to it by a test. `INDEXED BY` ties queries to index names, so renaming one fails loudly. Not changed: a profile's play history still costs about 6,000 rows to count once after a change, and deleting an account, `/admin`'s instance totals and bringing a guest's game by title still scan whole tables; each is rare.
**Revisit if:** `wrangler d1 insights --sort-by reads` shows a new top query, D1 gains query statistics so the planner finds these indexes on its own, or groups grow past the planned scale.

## D83. Play soon on the Wanted tab, counted and never named (2026-11-20)

Carlo, 2026-11-20: "do you think we are being too heavy on the 'no social pressure' thing? maybe we can surface what wants to be played a little more?", then "maybe a list of what wants to be played soon can fall under the 'wanted' section?" On his instance 4 of 12 members had marked 16 games while the group had planned 2 nights in the app, so most marks would run out unseen: a mark only did something on a planned night's page or in Play tonight with its person there. He took the defaults offered:
- **Counts, never names.** The Wanted tab opens with a Play soon shelf: the games on the group's shelf its members marked, each with how many ("3 want to play it", or "You and 2 more" for the viewer). Marks made before this were made under D64's "only you see your list", so none shows a name.
- **Shelf games only.** A game counts when a member's copy puts it on this shelf (`copyOnShelf`, so a hidden copy doesn't). Marks on games nobody here owns stay their person's own, and marks from someone waiting to be let in or suspended (D79) don't count.
- **Most marked first,** then the most recently marked. "Me too" under each marks it, as the game page's button does; a full list leaves it disabled, with a note saying how to make room.
- **Long lists:** both of the tab's shelves draw their first eight, then 60 more a press, as a profile's do (D70). The rest are already in the page's data, so showing them makes no request.
- **Cost.** The tab's reads go out as one batch (D59), where it made three round trips. `groupPlaySoonRead` checks every live mark (`activeMark`, about 8 rows a mark at the planned scale) and works out each game's owners once (a `MATERIALIZED` step, pinned in its plan test): 3,886 rows with 250 live marks on the planned-scale database, beside 3,666 for the wishes. Nothing is added to any other page.
- The demo seed marks nine games, dated when the file is made so they last their eight weeks from each reseed; the sandbox marks eleven, with Ada's list full.
- **Two more places, chosen as the lightest from a review of where marks could show (Carlo: "the best places only, let's not go too heavy handed"):** a game's page shows the same count under its owners, left out when the viewer is the only one (`gamePlaySoonRead`, through `play_soon_game`, a few rows a mark); and Play tonight's "choose one yourself" lists flag a game someone here marked with their name on its spine (Carlo moved it inside the row from a line under it), from the marks the picks already load, at no cost. Not taken: an owner's "happy to bring it", a Copy for the chat of the counts, and letting people who marked the same game see each other.
**Why:** people who wanted the same game never found out, and owners never knew what the group would like from their shelves. A count says what's wanted without anyone asking an owner by name, which is the pressure D64 guards against.
**Trade-offs accepted:** an owner sees that people want their game, and in a small group a count of one can be guessed. At the planned scale the Wanted tab reads about twice what it did. A count in the top bar or on the shelf was ruled out: it would run this read on every group page, and the cached catalog can't follow marks that expire by date.
**Revisit if:** owners feel nudged anyway, people who marked the same game want to find each other, or the Wanted tab shows up in `wrangler d1 insights --sort-by reads`.

## D84. A wish on the shelf is asked about, not turned into a Play soon mark (2026-11-20)

Carlo, 2026-11-20: "if a game on the wishlist is removed from it due to someone with a copy joining or someone adding it to the shelf, maybe the wishlist mark gets converted to a play soon mark? ... will this collide with the 5 play soon limit? how to resolve?" A wish stays when its game reaches the shelf: it leaves the Wishlist shelf and shows only as "Wanted by" on the game page. On his instance 13 of 52 wishes were on their group's shelf through another member. He took the defaults offered:
- **Ask, don't convert.** The Wanted tab opens, for the viewer alone, with "Wished for, now on the shelf": their wishes that a member here has now, with whose shelf ("On Bram's shelf", with the owners' colour squares), a Play soon button and "Take off my wishlist". Nothing changes until they press one.
- **The cap shows as it does everywhere.** With a full list the Play soon buttons are disabled and a line under the list says how to make room. Nothing is refused silently, nobody goes past five, and no mark they chose is pushed out.
- **The wish stays after marking.** They may still want their own copy, and the wish still counts in their groups that don't have the game. A wish they've marked leaves the panel and comes back if the mark ends while the game is still here. A row answered on the page stays with Undo until they leave, as on a profile.
- **On the Wanted tab only.** A line on the game page ("You wished for this, and it's on Bram's shelf now") was offered and not taken.
- **Cost.** One more read in the tab's batch, starting from the viewer's wishes (the primary key) and each game's copies, owners worked out once (`MATERIALIZED`, pinned in its plan test): 92 rows for someone with 15 wishes on the planned-scale database, where the page reads 7,882. It grows with the viewer's own wishes, about 6 rows a wish, not with the group. No writes, and none of the write paths that put a game on a shelf (adding a copy, an import, a pasted list, a BGG merge, unhiding, joining, being let in) changes.
**Why:** converting would have to pick a loser when the list is full (a mark refused silently, a list past the cap D64 also uses to limit hints in front of owners, or a chosen mark pushed out), would make marks nobody made that count on the Wanted tab and tilt Play tonight, and would drop the wish in groups where the game is still missing. A wish is per person across groups; a shelf is per group.
**Trade-offs accepted:** someone who never opens the Wanted tab never sees the question. The panel takes the top of the tab while it has rows.
**Revisit if:** people ask to have it done for them, or the panel's rows pile up because nobody answers them.

## D85. A touch doesn't preload a page; a mouse press still does (2026-11-21)

Carlo, 2026-11-21, picking the first of three options after `wrangler d1 insights --sort-by reads`: over a day the private instance's game page ran about 1,200 times, out of about 1,580 group page requests and 100 to 180 shelf loads, for 4 active members of 12. `app.html` preloads a link's data on "tap", and SvelteKit 3.1.1 starts that on `touchstart`, so a finger landing on a game tile to scroll the shelf loaded that game's page: about 15 queries and 110 rows each, an estimated 130,000 of the instance's 299,000 rows that day. The root layout now sets the body's `data-sveltekit-preload-data` on every `pointerdown`: "tap" for a mouse, "off" for a touch or a pen. `pointerdown` comes before `touchstart` and `mousedown`, and the mouse events a browser copies from a tap have none, so a tap loads once, on the click. Checked over CDP on the sandbox at 390px: three finger scrolls starting on tiles loaded 2 game pages before the change and none after; a tap loads once and opens the game; a mouse press still loads while held and the click reuses it.
**Why:** a mouse press nearly always ends in a click, so its head start costs nothing; a touch often doesn't. The other options were no data preloading anywhere (desktop clicks lose about 100ms as well) and turning it off on the long lists only (a list missed keeps the problem).
**Trade-offs accepted:** a tap on a phone starts loading about 100ms later than before. A touchscreen laptop preloads on a mouse press and not on a touch.
**Revisit if:** SvelteKit stops preloading on `touchstart`, or the next `d1 insights` still shows game pages far ahead of shelf loads.

## D86. Members who've been away, and their games off the shelf if a group chooses (2026-11-22)

Carlo, 2026-11-22: "admin setting toggle for inactive members, be able to set number of months before a member is considered inactive, additional toggle if inactive member has their games hidden from shelf. think about the safest, friendliest defaults." He took the seven defaults offered (STATUS item 70):
1. **Off unless a group turns it on**, on the Group tab under Settings, by the owner and co-admins (`can('rename')`). Until then nothing changes, as with probation (D79).
2. **"Away", not "inactive"**, the word the owner's 60 days already use (D51).
3. **6 months by default, 1 to 24.**
4. **Being around is more than opening the app**: the latest of a visit to the group, a play they were in, a night they came to or said they'd go to, and joining. A new `memberships.active_at` holds it, filled from existing plays and nights; `last_seen_at` stays the owner's away clock (D51).
5. **Away with their games kept**: folded into an "Away" list on the Group tab, and listed last (still pickable) for who's here, players, going, host and borrower. Picking them for a play or a night brings them back. Plays, the leaderboard, nights and profiles don't change, and the member isn't told.
6. **Their games leave the shelf only with a second switch, off by default.** Nothing is deleted or written to `hidden_copies`, so their own choices stay and the games come back when they do. Saving either switch, or fewer months, first names who goes away and counts the games that leave.
7. **"Mark as around"** for the owner and co-admins, which sets `active_at` to now.
It applies to everyone, the owner and co-admins too, without changing roles.
**Why:** a shelf that lists games of people who moved away or stopped coming offers games nobody can bring, and long member lists slow the pickers at the table. Counting plays and nights keeps someone who comes every week, while another member logs the plays, from going away.
**Changes D66:** a copy's owner was the only one who could take it off a group's shelf. With the second switch on, the owner and co-admins can, for every member at once and only while they're away. PRD open question 2 (co-admins removing others' copies) stays at no: nothing is removed.
**Trade-offs accepted:** a member who comes to nights that nobody records, and never opens the app, goes away after the months pass, until someone marks them as around or picks them for a play. With no cron, who's away is worked out at most once a day, on a visit to the group.
**Revisit if:** groups want the away member told, or want a per-member exception that never expires.
**From the 2026-11-22 audit (before release):** the daily check takes its cutoff from the group's row as it runs, since a visit could read the setting, the owner turn it off, and the visit's check then hide games with nothing left to bring them back; "That's right" on a night, moving a night with plays, and linking guest plays count as being around; a merge brings `off_shelf` up to date; the request that changes `off_shelf` answers with the new catalog version; the backfill doesn't count a night someone was marked as missing. Measured at the planned scale (50 members, 4,000 games), every existing read costs the same rows as before (the catalog 28,116, Wanted 1,140, a profile 3,871); the daily check reads 75 rows, a visit 1, a play's activity 16; the migration's backfill 37,870 once.
**Also accepted after the audit:** while an away member's games are off the shelf, a game only they own can't be logged, even if they bring it to a night. The member opening the app, or "Mark as around", brings their games back first. Carlo chose this over letting "who's here" bring them back for the evening (2026-11-22).

## D87. Teams in the play log: a fourth result, ranked by place (2026-11-22)

Carlo asked how logged plays handle team games, then: "take into account also more than 2 teams in a game, it's not common but possible." Until now a team was a tie (winners share 1st, the rest blank share last), which fails with three or more teams: Scores mode ranks seats (1, 1, 3, 3, 5, 5), so the middle team gets third-place points. Of three shapes (a fourth result ranked by place; a "Played in teams" switch that also takes team scores, about twice the work; a hint on today's ties), Carlo chose the first, then took the defaults for the rest (STATUS item 71):
1. **Teams is a fourth result** beside Places, Scores and Co-op. Players go in Team 1, Team 2, or "+ Team", up to one team per player; a team of one is allowed, for a traitor or one against the rest.
2. **Teams are ranked, not scored.** Pick the winning team, and with three or more, 2nd and further if you like; teams left blank share last, and tied teams share a place. Each player's row stores their team's place, in a new `play_players.team`, so the leaderboard SQL and the standings don't change.
3. **Numbered, not named.**
4. **Every player on a team gets the team's place points**, and the last team none. Uneven teams aren't adjusted.
5. **"You and Bram" counts the same team apart** ("On the same team 4 times, won 3"); "you won" and "they won" count only plays on opposite sides or without teams.
6. **The plays export gains a `team` column at the end**, empty for plays without teams.
Plays already logged stay as they are, since a tie can't be told from a team.
**Why:** a team ranked by place covers two teams, three or more, traitors and one against many in one form, and keeps the scoring the leaderboard already does.
**Trade-offs accepted:** no team scores are kept, so a team play's export has no score. Four who beat one each get first-place points; the leaderboard is for fun (D37), and splitting would make fractions.
**Revisit if:** groups want team scores recorded, or team names.

## D88. The demo's pages cached per data centre, and the plays page 25 at a time (2026-11-25)

Before announcing the app on Threads and Reddit, Carlo asked whether the traffic could bring his instance down. Measured on the live demo: a visitor who opens every page reads about 4,000 to 7,000 rows, and the free plan's 5 million daily reads belong to the account, which both instances share, so about 700 to 1,200 such visits in a day would take both down until midnight UTC, as on 2026-11-19. Of four options (the demo on its own account, caching its pages, a shorter plays page, the paid plan) he chose the second and third ("2,3").

1. **A signed-out visitor's demo pages come from Cloudflare's cache.** A GET of `/g/demo` or below, pages and `__data.json` alike, from a device with no session, no admin sign-in and no theme cookie of its own (Automatic counts as none) is answered from the data centre's cache (`caches.default`) before any query runs. On a miss the page renders as usual and a copy is kept for 5 minutes (`DEMO_CACHE_SECONDS`), keyed by the request's URL and the build, stored without `Set-Cookie`, and given back with the response's own `cache-control` so browsers keep nothing. Responses say `x-box-cache: hit` or `miss`. The rules are pure functions in `page-cache.ts`; the cache comes from `pageCache()` in the platform module, null on Node, Vercel, Netlify and in `vite dev`.
2. **The plays page shows the newest 25 plays**, widened to whole days, where D70 had 100. "Show older" brings the rest.

**Why:** the demo is read-only and the same for every signed-out visitor, so after the first visitor in a data centre each five minutes its pages read nothing. The plays page was the costliest page a visitor opens, about 1,200 rows on the demo's 140 plays; at 25 it reads about a quarter of that, on every instance.

**Trade-offs accepted:** demo pages can be up to five minutes behind a reseed. Signed-in visitors and anyone with their own theme pay full price. Each data centre keeps its own copies, so the first visitor in each location renders. A crawler walking many distinct addresses (`?before=`) misses every time. The demo still shares the account's limits with any other instance on it; only a separate account isolates it. The last-group cookie (D76) reaches only visitors whose page was a miss. A group with a long history clicks "Show older" more often. Cloudflare's docs say Pages Functions on `*.pages.dev` can use the cache; one forum report from 2023 says it kept nothing after deploy, so the first deploy checks `x-box-cache` on the live demo.

## D89. Points can follow a game's complexity (2026-11-26)

Carlo's idea: leaderboard points by a game's weight. He took the five defaults offered ("build with your recommendations"):

1. **A group setting, off to start**, on the plays page beside the podium points and the co-op rule, set by the same people (`set_points`). Turning it on or off rescores every play, as changing the points does.
2. **The multiplier is the game's complexity level** (D62), 1 to 5: its weight rounded to the nearest whole number, the level its page shows. Carlo asked about always rounding down; it stayed at nearest, because rounding down would score a 3.6 game labelled "Medium heavy" at ×3, while typed-in games, stored as whole levels, wouldn't move at all.
3. **A game with no complexity counts as 1**, so no bonus.
4. **Co-op wins scale too**: everything a play scores is multiplied. Wins and plays are counted as before.
5. **The current level counts.** Nothing is stored per play, so a level changing rescores that game's plays in every group with the setting on that played it.

**Why:** without it a play scores the same whatever the game, so points reward playing often (D37): four plays of a light game earn about four times what one long game does. The level keeps points whole, treats BGG and typed-in games alike, and keeps BGG's weight out of the plays export, whose `points` column reveals at most Box Populi's own label.

**Trade-offs accepted:** heavy games tend to have small tables, which already score more per seat, so the setting leans further toward them. D54 shares a typed-in game's details across groups, so a member who raises its level raises everyone's points for it in each group with the setting on. BGG's 30-day refresh (D80) rescores old plays when a weight crosses a level line. Counting the leaderboard again (D82) reads one row more for the setting, and with it on one `games` row per play in the period: on the demo's 140 plays, 2,307 rows before, 2,308 with it off, 2,448 with it on (measured locally, 2026-11-26).

**Revisit if:** a group wants a gentler curve (the level plus one, ×2 to ×6, was the flatter option offered) or its own multiplier per level.

## D90. Fixes from the 2026-11-29 audit (2026-11-29)

Carlo asked for a full audit: security, performance, fewer resources and calls, refactoring where possible, then testing everything. Four reviews ran in parallel (security, server and database cost, the browser, code structure). The database review measured against invented data at the planned scale (50 members, 1,485 shelf games, 3,781 copies, 2,900 plays, 504 nights). What was built:

- **PINs.** Choosing a PIN refuses the first guesses (`guessablePin`: one digit six times, runs up or down, two or three digits repeated, a short list of common patterns). Someone with a group's code sees every name at its front door, and the limits (D47) allow about 20 tries per name an hour, enough to try the commonest PINs on every name. The PIN fields' placeholder, `123456`, is gone. Changing a PIN signs out the person's other devices, as a new sign-in link does; setting the first doesn't.
- **Find on BoardGameGeek needs a full member** (D57, D79). A merge moves every group's copies, wishes, links and plays of a typed-in game, and someone waiting to be let in could add any of the group's typed-in games to their own shelf and merge it into an unrelated BGG game. The Add page hides the panel for them.
- **Smaller fixes.** A suspended member can't be the bringer of a typed-in game, as they already couldn't of a shelf copy. A typed-in game's picture address is capped at 2,000 characters, like a link: a 900 KB address put the catalog over the size `catalog_cache` keeps (D82), so every isolate rebuilt it. Guest names and link titles drop control and text-direction characters. "Join" from a device that's already a member does nothing, where it ran the "keep my games off this shelf" statements even for a suspended member. Paste a list answers refusals as `{ error }`, so the page shows the reason.
- **Fewer rows read** (measured, same data and harness): a catalog build 18,583 rows to 14,802 (copies sorted in JavaScript instead of a temporary B-tree), another member's profile 13,337 to 8,990 (the viewer's plays read once instead of game by game, no ORDER BY), the group layout 429 to 378 (the switcher's member counts dropped). The 30-day refresh (D80) writes only games that changed and bumps catalogs only for shown changes; `usersRated` left the catalog payload, since no page reads it and it changes on nearly every refresh. A play edit that keeps the game and the date no longer bumps the catalog.
- **In the browser:** the catalog's ETag is weak from the start, so Caddy (Docker, now with `encode zstd gzip`) can compress it without ending 304s; the Latin font is preloaded; the BGG logos load lazily; Find on BoardGameGeek and Paste a list stop when the Add page goes away; the shelf resets its length before drawing a new filter.
- **Structure:** `requireRole` returns the caller as `actor`, which took out 34 `locals.user!` assertions and three local wrappers; `play-actions.ts` went into the plays page; one `Actor` type, one `positiveId`, one `isFullMember`, one `refuseInactive`/`jsonError` (`server/http.ts`), one `andList`, `plural` and `typedNameMatches` (`src/lib/words.ts`, so the delete and transfer buttons enable exactly when the server accepts), one HTML escaper; six unused exports and the template's `src/lib/index.ts` removed. A lockfile update took `@vercel/nft` to a release with a patched `glob` (build time only).

**Why:** the security fixes close paths around D47 and D79 that the earlier audits didn't reach; the read savings are on the pages opened most (D82's model of a busy day).
**Trade-offs accepted:** a member whose PIN is 123456 keeps it until they change it. Changing a PIN now signs out a device someone wanted to keep, which they sign back in with the new PIN. Play tonight and a night's page now word an expansion's owners alike ("Ada’s, Dewi’s or 2 others"), the night page's shorter form gone. A kept suspension stays with a person who left, which the privacy page says. The triggers write more on a play: about 15 membership rows for a new five-player play and 35 for an edit (the history counters), a small part of the 100,000 writes a day. On 31 December the database counts the closing year as past, so that day a play makes both parts count again. The first All time view each 1 January counts the year just closed into the past part.
**Built after Carlo's "defaults"** (2026-11-29, his answer to six numbered choices; migrations 0029 to 0032):
1. **A suspension outlasts leaving.** A suspended member could leave and open the group's link again to come back as a full member. Leaving or being removed while suspended now keeps the suspension (`kept_suspensions`), and joining again puts it back, note and all. Deleting the account ends it, as it ends everything about the person, and someone who deletes their account and joins as someone new arrives like any stranger with the code.
2. **Plays before this year are kept apart.** A period that ends by this year's start is kept under `past_standings_version`, which only plays dated before it move; All time is that plus this year. Measured: All time after logging one play read 17,435 rows, where it read 62,014.
3. **Each member's play history under their own counter** (`memberships.outcomes_version`), moved only by a play they're in. Measured: a profile of someone who wasn't in the play stayed kept (8,992 rows), where it was counted again (about 16,000).
4. **The refresh walks an index** (`games_refresh_order`) of the instance's BGG games, oldest first, keeping the group's, up to 250 before falling back to gathering the group's games. Measured: 69 rows for the big group where it read about 19,000, per batch of 20; a small group whose games are newer than other groups' pays about 2,300 rows more (walk, then gather) on its batch or two a month.
5. **Last played and favourites come apart from the catalog**, from `/api/g/<id>/marks` under `marks_version`, and the browser adds them (`fetchCatalog`). A play or a heart now sends every member 4 KB of marks (3,501 rows to count once), where it sent the whole catalog again (107 KB compressed, and a rebuild of 14,802 rows). A catalog build is down to 11,298 rows. Every shelf, Play tonight and night page now asks for two things where it asked for one; both answer 304 while unchanged.
6. Not built: loading PlayForm, the dice and Who goes first only when opened, and `refreshAll: false` on the game page's toggles (Carlo's default: skip for now).

**Revisit if:** the denylist turns out to refuse PINs people reasonably pick, the Caddy assumption (a weak ETag passes `encode` untouched) fails on a real Docker host, or the walk falls back often on a live instance (`wrangler d1 insights` would show the gather query again).

## D91. Fixes from the 2026-12-24 audit (2026-12-24)

Carlo asked for a full audit four weeks after D90, with no feature work in between. Four reviews ran in parallel: security, server logic (which D90 hadn't targeted), the browser, and cost with docs. The CHANGELOG lists what changed. The choices behind it:

- **Pages under a group are keyed on the group** (`{#key data.group.id}` in the group layout). SvelteKit reuses a page's component when only the group id in the address changes, so its state carried over. Keying in one place covers every page, where resetting each page's state would miss the next one added.
- **The marks' version is `marks_version` plus `catalog_version`.** Favourites now follow the shelf (D66), so hiding a game has to move them. Both counters only go up, so the sum needs no migration or trigger. A shelf change makes the marks count again too, about 3,500 rows beside the catalog's 11,300.
- **A failed BGG refresh waits an hour**, not ten minutes: finding a big group's games can cost 19,000 rows, and a BGG token that stopped working would otherwise pay that all day.
- **Only security updates to dependencies.** Vite, fast-xml-parser, ws and wrangler moved; SvelteKit, Svelte and the adapters stayed, for the reasons in STATUS.md "Known issues".

**Trade-offs accepted:** switching groups draws the page afresh, so a filter set in one group doesn't carry to the next.

Carlo then took the default on each of the audit's four questions ("defaults", 2026-12-24):

- **A typed-in game is edited or merged only by a full member of every group that uses it** (`usedElsewhere` in `standing.ts`): on a shelf through someone else's copy, in a play, or on a night's bring list. This narrows D54 and D57. Checking only for groups where the person waits or is suspended would have left a way round, by leaving the group first. Wikidata games keep D54's rule: unrelated groups hold the same ones, so nobody could correct them. The game page says why the edit form is missing, without naming the group.
- **Changing a PIN ends the sign-in link and an unused sign-in code** (extends D90). Setting the first PIN ends neither.
- **Only a play logged after a Play soon mark clears it** (amends D64), dated no earlier than the day before the mark in UTC, because an evening in the Americas is the next day there.
- **Chosen chips get an edge, `--mark-line`**, the theme's yellow moved toward black (light) or white (dark) until it's 3:1 on every page colour. Chips in the dark label strip keep the plain yellow edge.

**Trade-offs accepted:** a group's owner can't correct a typed-in game whose holder is also in another group with it; the holder can. Someone who logged plays of their own typed-in game in a group they've left can't edit it any more. Yesterday's game logged after marking it today clears the mark.
