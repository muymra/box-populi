# Changelog

Box Populi uses semantic versioning and stays at 0.x until Carlo calls a 1.0 (DECISIONS D44). A minor version (0.3.0) brings new features, a migration, or a setting a hoster has to act on; a patch (0.2.1) brings fixes only. A version is cut at each production deploy and tagged in git as `v0.2.0` and so on. Each release says under **Upgrading** whether it has migrations or new settings; the steps are in [SELF_HOSTING.md](./SELF_HOSTING.md#upgrading). An instance shows its version in the footer and on `/admin`.

## Unreleased

## 0.14.1 (2026-12-24)

**Upgrading:** no migrations and no new settings. Docker hosts with their own reverse proxy: publish the app's port as `127.0.0.1:3000:3000`, so nobody can reach it past the proxy and forge the address the rate limits use.

- Switching to another group from its shelf, Group tab, Play tonight or Add page shows that group's own games and settings. The page kept the first group's: saving the Group tab's "away" or "new members" settings then wrote them into the second group.
- A game night opens again when two people bringing games have the same name (a member and a guest, or two former members). The page failed for everyone.
- Tapping "Log it" twice on a slow connection logs one play. If the connection drops, the form stays open with what you filled in; Paste a list, "which games to show" and the Wanted tab's answers keep their place too.
- A typed-in game that another group also uses can be edited, or merged by "Find them on BoardGameGeek", only by someone who's a full member of every group with it. Someone waiting in, suspended from or gone from a group could change its typed-in games through another group. Wikidata games stay open to every group that has them.
- Changing your PIN also ends your sign-in link and any unused sign-in code, so someone who learned the old PIN has no way back in. If you keep a link in a password manager, make a new one on Your account after changing the PIN.
- A Play soon mark made after playing the game the same day stays: only a play logged after the mark clears it. A play on the evening of the mark clears it in the Americas too.
- What you've chosen (people, times, answers, a day) has a darker edge in light themes, where the yellow alone was hard to tell from the page.
- Smaller fixes: Stop ends the wait in "Find them on BoardGameGeek" at once; a corrected picture address shows without a reload; the player-count fold on a game's page stays closed once closed; the points field keeps its numbers after saving; the plan-a-night button works after going back; screen readers hear a repeated dice roll and notes about guests in Who goes first.
- Hearts on games hidden from a group, or that only another group's shelf has, are no longer in the data the group's pages download. They were never shown, but a member could find them there.
- Wrong sign-in codes typed at one group's door no longer lock a person's PIN in another group.
- The Group tab's data says who is also in another group only to the owner and co-admins, who need it for merging.
- When BoardGameGeek answers with a notice instead of games, imported games keep waiting for their details; before, they were marked as unknown to BGG. A 30-day refresh that fails is tried again after an hour, not a month later.
- A shelf too large to keep in the database's cache loads again (it came back empty on every server but the one that built it).
- Deleting or merging a member who had borrowed a game updates the lender's other groups. A game's new details from a Wikidata search show on shelves right away.
- A drawn play no longer counts as "someone else won" on a profile.
- "Your games" and Paste a list keep half-known ranges: "2+" is two or more, "-90" is up to 90. A title such as "#Hashtag" isn't skipped as a comment.
- Moving a night or renaming a group no longer makes every member download the shelf again.
- Unused sign-in codes are deleted when the next one is made. The privacy page says so, and that a group's members see when you were last there.
- Dependencies: Vite, fast-xml-parser and ws updated for security advisories.

## 0.14.0 (2026-11-29)

**Upgrading:** four migrations, `0029_suspension_kept.sql` to `0032_catalog_marks.sql` (a table, three columns, an index and triggers). On Cloudflare, note a Time Travel bookmark and export a backup first, then apply them before deploying (SELF_HOSTING.md "Upgrading"). Docker, Vercel and Netlify apply them on their first request. No new settings and no demo reseed. Docker hosts get compression from the updated `Caddyfile`.

- Choosing a PIN refuses the ones anyone would try first: one digit six times, runs like 123456 or 654321, and repeats like 121212. PINs already set keep working.
- Changing your PIN signs out your other devices, as making a new sign-in link does.
- A suspension outlasts leaving: someone suspended who leaves a group, or is removed, and joins again with its code comes back suspended, with the same note.
- Someone waiting to be let in can no longer use "Find them on BoardGameGeek", which changes every group's copies and plays of a typed-in game.
- Someone suspended in a group can't be named as bringing a typed-in game to a night, as they already couldn't for a game on their shelf.
- Paste a list says why it was refused (suspended, archived, waiting) instead of "Something went wrong".
- A typed-in game's picture address is limited to 2,000 characters, like a link's.
- Guest names and link titles drop invisible control and text-direction characters, which could make one name read as another.
- Play tonight and a night's page name an expansion's owners the same way: "Ada’s, Dewi’s or 2 others".
- Logging a play or a heart no longer makes every member download the whole shelf again: when each game was last played and who loves it come separately, a few kilobytes, and the shelf adds them.
- Fewer database reads: building a group's shelf data reads about 40% fewer rows, another member's profile about a third fewer, and the group pages a little less. "All time" on the plays page no longer counts every play the group ever had after each new one, and a member's profile is counted again only when a play they're in changes. BGG's 30-day refresh finds a big shelf's due games in under a hundred rows instead of about 19,000, and no longer makes every member download the shelf again when a game came back unchanged.
- Leaving the Add page stops "Find them on BoardGameGeek" and Paste a list from asking for more. The shelf no longer draws hundreds of games for a moment when a filter changes after scrolling far down. The font starts loading with the page, and the BGG logo in the footer waits until it's near the screen.
- Docker: Caddy compresses pages and the shelf's data (`encode zstd gzip`), which the app on Node sent uncompressed.

## 0.13.0 (2026-11-26)

**Upgrading:** one migration, `0028_points_by_complexity.sql` (a column on `groups` and two triggers). On Cloudflare, note a Time Travel bookmark and export a backup first, then apply it before deploying (SELF_HOSTING.md "Upgrading"). Docker, Vercel and Netlify apply it on their first request. No new settings, and no demo reseed.

- Points can follow a game's complexity. On the plays page, under Points and export, co-admins and the owner can turn on "Multiply points by the game's complexity": every point a play gives, co-op wins included, is multiplied by its game's level, Light ×1 up to Heavy ×5 (the level on the game's page). A game with no complexity counts as Light. It's off unless a group turns it on, and turning it on or off rescores every play. Wins and plays don't change.

## 0.12.1 (2026-11-25)

**Upgrading:** no migrations and no new settings, so no backup is needed: pull and deploy. No demo reseed.

- The plays page shows the newest 25 plays at a time, down from 100, and "Show older" brings the rest. It reads about a quarter of the database rows it did.
- On Cloudflare, a demo group's pages are kept by each Cloudflare data centre for five minutes and served to signed-out visitors without reading the database, so a rush of visitors to the demo no longer uses up the account's daily D1 reads. After a reseed the demo can be up to five minutes behind. Signed-in visitors, and anyone who picked their own theme, always get a fresh page.

## 0.12.0 (2026-11-25)

**Upgrading:** two migrations, `0026_play_teams.sql` (a column on `play_players`) and `0027_away_members.sql` (columns on `groups` and `memberships`, filled from the plays and nights already logged, a trigger, and the `group_copies` view recreated). On Cloudflare, note a Time Travel bookmark and export a backup first, then apply them before deploying (SELF_HOSTING.md "Upgrading"). Docker, Vercel and Netlify apply them on their first request. No new settings, and no demo reseed.

- Plays can be logged as **Teams**, two or more: put each player in a team, then pick the winning team (and with three or more, the next places if you like). Everyone on a team gets its place and points, so three teams now score 1st, 2nd and last, where scores shared out between seats gave the middle team third-place points. A team can be one player, for a traitor or one against the rest. Plays lists show "Ada & Kai 1st · Bram & Chen 2nd", a profile's "You and Bram" counts plays on the same team apart instead of as a win over each other, and the plays export gains a `team` column at the end.
- A group can mark members as **away**: on the Group tab, under Settings, "Away members" (off unless turned on) counts someone away after some months (6 to start with, 1 to 24) without visiting, being in a play or coming to a game night. They fold into an "Away" list under the members and come last when picking who's here, players, who's going, a host or a borrower. A second switch, also off, takes their games off the group's shelf until they're back; nothing is deleted, and a visit or a play brings them back at once. Before saving, the setting names who'd go away and how many games would leave. The owner or a co-admin can mark an away member as around.

## 0.11.0 (2026-11-21)

**Upgrading:** no migrations and no new settings, so no backup is needed: pull and deploy. Reseed a demo group to give its Wanted tab Play soon marks; nothing breaks without it.

- The Wanted tab opens with **Play soon**: the games on the shelf that people here would like to play soon, the most marked first, each with how many marked it ("3 want to play it", or "You and 2 more"), never who. "Me too" under a game puts it on your own Play soon list. Games nobody in the group owns stay off it, as before.
- The games nobody in the group owns are now headed **Wishlist**, under Play soon, and both lists show their first eight games, then "Show all", so a long wishlist no longer runs down the whole page.
- A game's page says how many people would like to play it soon ("3 people would like to play it soon"), never who, and in Play tonight's "choose one yourself" list a game someone here marked carries a small flag with their name, as its picks already said in a line. On a phone, flags on a game's row there wrap inside the row instead of running past it.
- When a game you wished for reaches the group's shelf, the Wanted tab asks you about it: "Wished for, now on the shelf" (only you see it) lists those games with whose shelf they're on, a Play soon button and "Take off my wishlist". Your wish never turns into a Play soon mark by itself.
- A game night's page no longer sends each member which games the people going marked Play soon. You get your own marks, and when you're going, other people's marks on your own games, which is all the page ever showed. Its suggestions now lean only towards those, and the page reads about a quarter of the database rows it did.
- On a phone or tablet, a finger that lands on a game to scroll the shelf no longer loads that game's page in the background; a page loads when you tap it. A mouse press still starts loading before the click. On one group of 12 those background loads were close to half the database rows read in a day.
- A game's page finds who in the group owns its expansions from the expansions' own copies: 2 database rows for a game with no expansions, where it read a few for each member (42 on a group of 12).
- The game page's Play soon hint, the privacy page, the home page and the README now say that the group sees how many people marked a game, never who.

## 0.10.0 (2026-11-20)

**Upgrading:** one migration, `0025_read_costs.sql`. On Cloudflare, note a Time Travel bookmark and export a backup first, then apply it before deploying (SELF_HOSTING.md "Upgrading" has the commands and how to roll back). Docker, Vercel and Netlify apply it on their first request. It adds indexes, two columns on groups and two tables where the app keeps counts and the built catalog, filled in as pages are opened; nothing anyone sees changes. No new settings, and a demo group needs no reseed.

- Pages read much less of the database once a group is large: at 50 members and 1,500 games, the Group tab reads about 1,000 rows where it read 35,000, a profile about 6,000 where it read 31,000, the plays page 3,700 where it read 22,000, Wanted 1,750 where it read 17,400, and the shelf's 30-day refresh check one row until something is due. Counts and the built catalog are kept until something changes. Hosters on Cloudflare's free plan stay further from the 5 million daily reads. The group cards on the home page can show a game count from just before a change, until someone opens that group's shelf.

## 0.9.0 (2026-11-19)

**Upgrading:** no migrations and no new settings, so no backup or demo reseed is needed: pull and deploy. Hosters on Cloudflare's free plan should take this release soon, for the first line below.

- Fixed: loading a group's shelf read far more of the database than it needed (about 62,000 rows for a shelf of 250 games, now about 1,500), so on Cloudflare's free plan a busy day could use up D1's 5 million daily reads and every page answered with an error until midnight UTC. Hosters on the free plan should upgrade to this release.
- A game night's "Suggest three" has a "Fillers too" checkbox, as Play tonight does: ticked, it also suggests up to three short, light games from the shelves of the people going, in a row of their own, and the three leave fillers to that row.
- Game details from BoardGameGeek are fetched again once they're 30 days old, so a new game's complexity and "best at" votes catch up as BGG's settle, and box art BGG has moved shows again. It happens quietly when someone opens the shelf, a few games at a time. Hosters applying to BGG: SELF_HOSTING.md's sample application now says details are refreshed at most every 30 days.
- Screen readers now hear "Copied" (or "Couldn't copy") when you use a copy button, and VoiceOver reads a message that repeats, such as "Saved." twice in a row, both times.

## 0.8.0 (2026-11-13)

**Upgrading:** three migrations, `0022_night_about.sql`, `0023_group_chat.sql` and `0024_member_standing.sql`. On Cloudflare, note a Time Travel bookmark and export a backup first, then apply them before deploying (SELF_HOSTING.md "Upgrading" has the commands and how to roll back). Docker, Vercel and Netlify apply them on their first request. They give game nights a place for a description and pictures, groups a place for a chat link and the probation setting, and members a standing; nothing changes for a group until someone uses them, and probation starts off. No new settings. Reseed a demo group to give its next night a description; nothing breaks without it.

- A game night can have a description: where to park, what to eat, that the doorbell's broken. Whoever planned the night, and co-admins and the owner, write it while planning or later under "Change the name, date, place or description…". Web addresses in it become links. Under it, "Add pictures…" takes up to four pictures that are already online, by their web address; they show on the night's page and open full size when tapped. Box Populi doesn't keep a copy, so the site they're on sees who looks at them. Before the night, "Copy for the chat" includes the description and the picture addresses.
- The owner and co-admins can link the group's chat (a WhatsApp, Signal or Telegram group, a Discord server, a Facebook group) under Settings on the Group tab. Members then find "Open WhatsApp group" (or whatever it is) on the Group tab and beside "Copy for the chat" on every game night, and someone who joined in the last two weeks gets a note about it on the shelf. Only members see it: not the front door, and not demo visitors.
- A group can ask new members to wait to be let in: "New members" under Settings on the Group tab, off unless you turn it on. Someone who joins then waits until the owner or a co-admin taps "Let in" (or "Decline…"); meanwhile they can add their games and look around, but can't take part, open other members' pages or see the join code. Turning it off lets everyone waiting in, after a warning.
- The owner or a co-admin can suspend a member from their Manage panel, with an optional note for them, as a step before removing them or reinstating them. A suspended member can still sign in and look around, but can't change anything in that group; their games, plays and nights stay.
- The Group tab's Settings fold: each setting shows as its name and current value, and opens to change it, so the panel is less than half its old length.

## 0.7.0 (2026-11-12)

**Upgrading:** one migration, `0021_copy_players_with.sql`. On Cloudflare, note a Time Travel bookmark and export a backup first, then apply it before deploying (SELF_HOSTING.md "Upgrading" has the commands and how to roll back). Docker, Vercel and Netlify apply it on their first request. It gives each copy a place for its owner's count; nothing changes until someone sets one. No new settings, and a demo group needs no reseed.

- If your expansions stack in a way BoardGameGeek's counts can't say (two that each add a player), say how many your copy takes on the game's page, under your name: "With your expansions, how many can play?". The shelf then shows "3–5p · 🧩7", the players filter and Play tonight count it while your copy is there, and everyone sees it's your count. The link to set it starts folded unless the group has an expansion of the game. "Download your games" on Your account has it too, in a last column, `players_with_expansions`.
- A game night's "Suggest three" counts expansions as Play tonight does: one a member going has, or one on the bring list. With Bram going and his 5-6 Player Extension, Catan can come up for six. Its suggestions and search results say so under the game, as Play tonight's rows do.
- Two expansions with the same count show it once after the puzzle piece ("🧩3–6", not "🧩3–6, 3–6").
- Box Populi can go on a phone's home screen, or be installed as an app on a computer: Chrome's menu has Install or Add to Home screen, Safari has Share, Add to Home Screen. It opens in its own window, with the cube mark as its icon and the instance's name under it, straight onto the group you had open last on that device. It still needs a connection. On an iPhone the app keeps its own sign-in, so the first time you sign in there with your group's code and your PIN.
- On a phone or tablet, small buttons, filter chips, the people toggles, the edit and remove buttons, dropdowns and the cube mark in the top bar are at least 44 pixels tall, so they're easier to tap. With a mouse nothing changes.
- Screen readers hear a game on the shelf as "Catan, 1995. 3 to 4 players, 60 to 120 minutes. Owned by Ada" instead of "3–4p · 60–120 min", and Play tonight's "We played this" says which game. Messages that appear after you save something ("Saved.", "Link added.", "Marked as lent.") are now read out, as is Play tonight's note when it starts over.
- Game night, the leaderboard and the Group tab have their own page titles, and going back to the shelf or the home page in the app no longer leaves the last page's title on the tab.
- If the theme picker can't save your choice, it says so and goes back to the theme you had. If a copy button can't reach the clipboard, it says "Couldn't copy" and shows the text to copy by hand.
- Going from one game's page to another (an expansion's, say) starts the new page fresh, instead of keeping a form you had open on the first.

## 0.6.1 (2026-11-11)

**Upgrading:** nothing to do: no migrations and no new settings. Deploy as usual.

- A game that an expansion in the group adds players to now shows the expansion's own count beside its own on the shelf and at Play tonight, after a puzzle piece: Catan reads "3–4p · 🧩5–6" when someone has the 5–6 Player Extension. Play tonight's rows add "🧩 5–6 with the 5-6 Player Extension (Bram's)" whenever it's there, not only when tonight's count needs it, and the "choose one yourself" list shows it too, which it didn't before. On a phone, a cube with the puzzle piece leaves out its play time.
- The footer credits BoardGameGeek with BGG's own "Powered by BGG" logo instead of a text badge, in white on dark themes.

## 0.6.0 (2026-11-11)

**Upgrading:** one migration, `0020_group_rules.sql`. On Cloudflare, note a Time Travel bookmark and export a backup first, then apply it before deploying (SELF_HOSTING.md "Upgrading" has the commands and how to roll back). Docker, Vercel and Netlify apply it on their first request. It gives each group its co-op and filler settings and its "Not played lately" window, at the values every group had. Seven new optional settings, each defaulting to today's behaviour: `DEFAULT_POINTS`, `OWNER_AWAY_DAYS`, `SESSION_DAYS`, `PLAY_SOON_DAYS`, `PLAY_SOON_MAX`, `HERE_RESET_HOURS` and `ADMIN_SESSION_HOURS` (SELF_HOSTING.md step 4). One change people will see at once: past co-op wins now count as wins and score a point each, so leaderboards may reorder. A demo group needs no reseed.

- The plays page and its export cover last year and earlier years too: "2025" sits beside this year when it had plays, and older years are in an "Earlier" list.
- The Game night tab links to past nights ("Past nights"), which live on the plays page.
- The plays export has a `night_id` column that matches the game nights export, so the two join in a spreadsheet. The nights export's `came` column now counts who came the way a night's page does (anyone in a play on it came) and is filled in for every night that has been; people who played without answering get a row too.
- The colour themes' sources are credited in the README.
- A co-op win counts as a win and 1 point for each player at the table, whatever the group's points; a co-op loss is neither. Past co-op wins count, so the leaderboard may reorder, and members' wins on their pages go up. The plays export's `points` column fills in for co-op plays too.
- Co-admins and the owner can set what a co-op win scores and whether it counts as a win, on the plays page under the points.
- Co-admins and the owner can set what Play tonight calls a filler on the Group tab: the longest play time and the complexity it stays under. Play tonight's hint names the group's numbers.
- Co-admins and the owner can set how far back the shelf's "Not played lately" filter looks, on the Group tab. The filter's label names the window.
- An expansion that changes how many can play counts on the shelf and at Play tonight: with someone's 5–6 Player Extension, Catan shows for 6, flagged "With expansion", and Play tonight's row says "With the 5-6 Player Extension (Bram's)". At Play tonight it counts when its owner is here or it's on tonight's list. The game page adds "Up to 6 with the 5-6 Player Extension (Bram's)" under the players. Each count stays BoardGameGeek's own, and only expansions from BoardGameGeek are linked to their games.
- Links pasted in a chat app show a card: the home page, a group's link ("Join Sandbox on Box Populi"), the demo, and the sign-in page, where game night links land for anyone not signed in. The picture is the cube mark in the instance's theme colours, or the instance's logo when it has one. Group cards name the group, never its members. With `SEARCH_ENGINES=block`, `robots.txt` now lets chat apps' preview crawlers read the join and sign-in pages and the picture, so join links get a card there too; everything else stays disallowed.
- Hosts can set the podium points groups start with (`DEFAULT_POINTS`), how long an owner can be away before a co-admin may take over (`OWNER_AWAY_DAYS`), how long a device stays signed in (`SESSION_DAYS`), how long Play soon marks last and how many a list holds (`PLAY_SOON_DAYS`, `PLAY_SOON_MAX`), when who's here resets (`HERE_RESET_HOURS`) and how long the admin sign-in lasts (`ADMIN_SESSION_HOURS`).

## 0.5.1 (2026-11-10)

**Upgrading:** nothing to do: no migrations and no new settings. Deploy as usual.

- Ticking a play's game night while editing it no longer ends on "Something went wrong". The play was saved; the page failed to redraw the form afterwards.
- An unexpected error's page shows a short reference ("Error 500 · ref K7M4PQ"), and the instance's logs carry the same reference with what failed, so a report can be traced (SELF_HOSTING.md "When something goes wrong").

## 0.5.0 (2026-11-10)

**Upgrading:** three migrations, 0017 to 0019. On Cloudflare, note a Time Travel bookmark and export a backup first, then apply them before deploying (SELF_HOSTING.md "Upgrading" has the commands and how to roll back). Docker, Vercel and Netlify apply them on their first request. They correct plays saved on the wrong day, decode codes like `&#039;` in stored BGG names, and store each member's colour; nobody's colour changes. No new settings. If you run a demo group, reseed it to get its favourites.

- Game names from BoardGameGeek no longer show codes like `&#039;` in place of an apostrophe; names already on shelves are fixed when you upgrade, along with mechanics and themes.
- After a game night, its page shows how it went: who came, what got played and who won, and what was brought but not played, and "Copy for the chat" copies that. Who came starts as who said they'd go; anyone in a play logged that night counts as there. You can say whether you came, and co-admins can for anyone or confirm the list in one tap. Play counts on profiles and the plays page, Play soon, and the nights export (a new `came` column) follow it.
- Logging a play on a day that had a game night puts it on that night ("At Café, that day's game night"), and you can untick it; editing a play can move it onto or off a night. A play logged from a past night's page now gets the night's date instead of today's.
- Plays saved on the wrong day by the bug above are corrected when you upgrade: a play logged after its night takes the night's date, and one moved to an earlier day leaves the night it no longer matches.
- Member profiles: tap a member's name (Group tab, a game's page, the leaderboard, play rows, a night's page) for their page in the group: how often you've played together and who wins, games you both love, their games you haven't played yet, their record and wants. Your name in the top bar opens a menu with "Your profile in <group>": your own page adds figures only you see: your year by month, your win rate by table size, who you play with most, how much of your shelf gets played, and your Play soon list. It shows only what the group could already see.
- The showcase home page (`INSTANCE_MODE=demo`) draws its example shelves the way the shelf looks now and has a part on favourites and Play soon; its link preview is retaken to match. The demo group's members have favourites, so the demo shows the heart, the Favourites filters and the Most loved sort. Reseed the demo after upgrading to get them.
- The "Shelf" button on a game's page goes back to where you were on the shelf, with your filters, as the browser's Back does. It used to open the shelf from the top with no filters.
- A game's links section is now "Rules, videos and files", with "Add a link", so score sheets, player aids and 3D-printable inserts have a place too. The title's example follows the kind you pick.
- Your own profile lists your favourites, and you can take a game off your favourites, Play soon or wants from there. A removed game stays on the list, struck through, with Undo until you leave the page.
- Members keep their colour when someone leaves the group; a new member takes a free colour. There's a third round of colours, dotted, so up to 24 members look different (members 17 and up in a big group get new looks). On a profile, when you and the other person share a colour, their side of "You and Bram" switches to another pattern so the two of you differ. Migration `0019_member_colors.sql`; nobody's colour changes on the upgrade.
- Once a game night is over, its going list, guests and bring list stay as they were, and "stayed home" can't be changed: who came is what you change afterwards. This stops anyone rewriting who came, or clearing someone's Play soon mark, after the fact.
- Moving a game night to another day moves its plays with it. A night with plays can't move past today.
- Editing a play on an older game night no longer takes it off the night. The log form offers the last 90 days of nights; log a play on an older night from that night's page.
- The plays page shows the play history a page at a time, newest first, with "Show older" at the end; older game nights no longer say "No plays logged" when they had plays. The leaderboard is worked out in the database, so "All time" stays fast on a long history.
- The admin page counts each group's copies as its shelf shows them, leaving out games a member hid from that group.
- Profiles, a night's page, game pages and the plays page ask the database for much less on a big group, and a profile's shelves show 60 more games a press. Striped and dotted member colours show in older browsers too.
## 0.4.1 (2026-11-09)

**Upgrading:** nothing to do: no migrations and no new settings. Deploy as usual. If you run a demo group, reseeding it now always refreshes what visitors see.

- The shelf fills out its last row with empty compartments, so a filtered or short shelf doesn't stop partway along.
- The Wanted tab is drawn like the shelf: compartments with depth, each box at its cover's shape, every game the same size, the most wanted marked with a "Most wanted" tag instead of a double-size box that blew its small picture up. Empty compartments fill out the last row.
- A game's page shows its box at the cover's own shape, as the shelf does, instead of cutting every cover to one frame.
- Fixed: reseeding the demo kept its old catalog version, so visitors and the server's in-memory copy could go on seeing the demo from before the reseed. Each seed file now carries a new version.

## 0.4.0 (2026-11-09)

**Upgrading:** five migrations, 0012 to 0016. On Cloudflare, note a Time Travel bookmark and export a backup first, then apply them before deploying (SELF_HOSTING.md "Upgrading" has the commands and how to roll back). Docker, Vercel and Netlify apply them when the app starts. No new settings. Invite links now end in a key: share the new link from the Group tab; links shared before keep working.

- Favourites: a heart on any game on your group's shelf. The game page says whose favourite it is, the shelf can show only favourites (anyone's or yours) and sort by the most loved, and Play tonight leans towards what the people there love.
- Play soon: mark a game you'd like to try, or get to the table again soon. Only you see your list. Play tonight leans towards it when you're there and says so; when someone going to a night you're going to picks what to bring, their own games on your list say only that someone going would like to play them. Up to five games; a mark clears once you've played the game, after a night it was brought to, or after eight weeks.
- A guest who joins the group can take over their guest plays, so their wins and points count on the leaderboard. The owner or a co-admin does it from the member's row on the Group tab, with "Plays as a guest…".
- Your games download now includes your favourites and Play soon list.
- Fixed: a typed-in game that had a BoardGameGeek id never got BGG's details, and searching for it offered your own typed-in copy instead of the BGG game. Loading details now upgrades it, as it does Wikidata games.
- Group codes and sign-in codes are harder to mix up. Both fields tidy what you type (capitals, no spaces; the sign-in code gets its dash). Typing a sign-in code where a group code goes shows a hint and, if sent, says where it belongs, and the other way round. The example sign-in code no longer starts like the example group code.
- Pages ask the database once or twice instead of up to 16 times, so they cost the site less on Cloudflare's free plan and load a little faster.
- Games with box art show their name under the box on the shelf, since the art's own title is often cropped.
- The shelf has depth: each cube is drawn as a little compartment lit from the upper left, every box stands on its floor with a soft shadow, and the name and caption sit on the floor in front of it. Box art keeps its own shape, so a wide box stands low and a card game's tall one stands narrow, instead of every cover being cut to one frame and losing the ends of its title.
- Complexity has five levels, the labels BGG gives its voters: Light, Medium light, Medium, Medium heavy and Heavy, each game taking the one its weight rounds to. The shelf filter, Play tonight's limit and the edit form use all five, so the shelf narrows further (party games apart from gateway games). Ratings members gave typed-in games carry over to the same level.
- Fixed: a cover taller than its box (a card game's, say) stretched its cube and pushed that game's name and caption below the rest of the row.
- Box Populi asks BoardGameGeek less. A search for the same words within a week is answered from the instance's own copy, the Add page waits a little longer after you stop typing, and imports, loading details and Find on BoardGameGeek wait for a quiet moment between requests, so they take a few minutes longer. Searches you wait on are as quick as before.
- The admin page shows how many requests this instance sent to BoardGameGeek today and in the last week, and how many BGG asked it to slow down.
- Hide games from a group: on a game's page, "Hide from Office" keeps your copy off that group's shelf while your other groups still see it. Nobody there sees it or knows anything is hidden. Add games lists what you've hidden in that group and has **Hide new games here**, which shows only the games you tick and keeps anything you add later hidden there. Joining a group when you already have games can keep them all hidden until you pick.
- Invite links now end in a key (`/join/K7M4P-…`). Someone sending a flood of wrong codes can no longer lock a group's members out of signing back in: the link keeps working, and only typed codes wait. Links you shared before keep working as they did; the Group tab shows the new one. Making a new code makes a new link too.
- Wrong PINs are counted per group, so a flood at one group's door no longer locks every group on the site out of PIN sign-in.
- Merging an old entry now only goes into an entry that's in this group alone, since a merge moves games and favourites that show in every group the entry is in.
- Faster on big groups: typing in the shelf's search no longer lags with over a thousand games, Play tonight and a game night's page draw at once from the shelf you already loaded, and a game page, a night's page, the Group tab and Your account ask the database far less (new indexes, and the shelf's data is built once per change instead of once per member).
- Fixed: changing a game's picture a second time in a group kept the first picture.
- Fixed: typing in the shelf's search and opening a game straight away put the search in the game page's address, and Back lost it.
- Fixed: leaving the Add page during a BoardGameGeek collection lookup kept asking BGG for up to a minute.
- Play soon marks clear only after nights planned ahead of time, and Play tonight and the night page only see marks for games on the group's shelf.
- The game page's picture loads first. Pages refuse to be framed by other sites.
- Docs: SELF_HOSTING.md explains rolling back an upgrade with D1's Time Travel, and loading an export into an empty D1 database with `scripts/restore-order.ts` (an export used to stop on its own table order).

## 0.3.4 (2026-11-09)

**Upgrading:** nothing to do: no migrations and no new settings. Deploy as usual.

- Fixed: on Cloudflare's free plan, busy evenings could end in "Error 1102: Worker exceeded resource limits" or an "Internal Error" inside a group. Pages now cost the site less work: a game's page loads when you click it rather than when the mouse passes over it, the shelf draws itself in your browser, the site icons no longer go through the app, and every group page asks the database fewer times.
- An icon for the home screen when you add Box Populi to an iPhone.
- Docs: SELF_HOSTING.md step 1 walks through BGG's application form field by field, with example answers.

## 0.3.3 (2026-11-09)

**Upgrading:** nothing to do: no migrations and no new settings. Deploy as usual.

- Games you typed in, or added from Wikidata, can now be found on BoardGameGeek once your instance has a BGG token. The Add games page says how many of your games have no BoardGameGeek details and looks each one up for you. Tick the right matches and each becomes the BoardGameGeek game, with complexity, mechanics and best-at counts, keeping its copies, links and plays.
- Running the BoardGameGeek import again now also lists the games on your shelf that aren't in your BoardGameGeek collection anymore. Tick the ones you've sold or traded and they come off your shelf in the same step; nothing is removed unless you tick it. The import says you can run it again for new games, and a repeat import's preview counts the new games first.

## 0.3.2 (2026-11-08)

**Upgrading:** nothing to do: no migrations and no new settings. Deploy as usual.

- A demo instance's home page shows a preview when its link is pasted in Discord, Messenger, Instagram and the like: the headline, a line about Box Populi and a picture of the example shelf.
- Heavy now starts at a complexity of 4 instead of 3, so the Heavy button and the picker's "not too heavy" set apart only the really heavy games. Games from 3 to 4 count as Medium.
- Fixed: some games from Wikidata showed another language's name ("Projekt Manhattan") or didn't turn up in search at all (Jump Drive). Wikidata keeps their English name as a name for every language, which Box Populi didn't read.

## 0.3.1 (2026-11-08)

**Upgrading:** nothing to do: no migrations and no new settings. Deploy as usual.

- Filling in a game's details now fixes it for every group that has the game, not only yours. The picture still shows only in the group that set it, and an editor's name shows only to groups they're in. What a group corrected for itself earlier moves onto the game the next time someone saves its details.
- A game's complexity is now set as Light, Medium or Heavy, the same three levels the shelf filters on. The form used to offer 1 to 5 with "heavy" twice.
- Fixed: building for Docker, Vercel or Netlify failed in every release so far, because the play log loaded the Cloudflare-only database module.

## 0.3.0 (2026-11-08)

**Upgrading:** apply migrations 0008 to 0011 (PINs, sign-in codes, archiving, the admin log's new action). `GROUP_CREATION` now defaults to `admins`: set it to `anyone` if everyone should keep creating groups. On the admin page, a group must be suspended before it can be deleted.

- The Plays page exports game nights too: who came, their answers and each game they brought, as a second CSV beside the plays. Your account links both per group, and deleting a group offers both first. On the admin page, "suspend it first" opens the Suspend form.
- The admin page's group Manage is laid out like a member's on the Group tab: Access, the owner's way in, and delete at the foot, one confirmation at a time. The host can delete only a suspended group, the warning names the plays and game nights it takes, and the suspend message is labelled as the one members read. Each action says when it's done. **Upgrading:** to delete a group from the admin page, suspend it first.
- An owner deleting a group is told that nobody is notified, can download everyone's plays from the confirmation, and sees "… is deleted" on Your account afterwards. The delete button waits for the typed name.
- The group's link says "use a sign-in code" instead of "use a code from an admin".
- Fixed: the archived banner told co-admins they could delete the group.
- Your account has a "Your data" panel: download your games and wishlist as a spreadsheet that pastes into any Box Populi, and the plays you were in for each group. Deleting your account or a group points to the downloads first.
- Once a group's owner hasn't been in it for 60 days, a co-admin can take over as owner, and the owner becomes a co-admin. The Group tab says so to both.
- The host can make a one-time sign-in code for a group's owner who forgot their PIN and has no signed-in device, from `/admin`, with a reason in the admin log. The group's link tells owners to ask the host. Needs migration 0011.
- A suspended group no longer shows its join code, since nobody can join it while it's suspended.
- In two or more groups, the group name at the top opens a list of your groups to switch between; you stay on the same tab. Create a group explains what a group is for, and the README answers when to start a second one.
- The owner can archive a group they've stopped using (a co-admin can too once the owner hasn't been in the group for 60 days, and the Group tab says so): it turns read-only, its join link closes, and it moves to an "Archived" list at the end of Your groups, ready to restore. Deleting a group is now only possible once it's archived. Needs migration 0010.
- Fixed: the next game night on a Your groups card showed as a boxed card on three lines.
- A member's Manage panel on the Group tab is grouped: role as Member | Co-admin with "Make owner…", getting in (PIN status, sign-in code, or why not), and merge and remove at the foot, one confirmation at a time. Opening it no longer moves the settings panel. Making someone a co-admin asks first, and handing over ownership asks you to type their name.
- Members without a PIN see a note on the shelf to set one; the owner and co-admins see "No PIN yet" beside them on the Group tab.
- An owner or co-admin can make a one-time sign-in code for a member who lost their PIN and every device, and merge someone's old entry into the new one they joined as. Both only for people in that group alone. Needs migration 0009.
- Only the hoster creates groups unless `GROUP_CREATION=anyone` is set. **Upgrading:** instances that never set `GROUP_CREATION` and want anyone to create groups must now set it to `anyone`.
- A group's link is now its front door for joining and for coming back: new people pick a name and a six-digit PIN; on another device, tap your name and type your PIN. Existing members set a PIN in Your account. Joining no longer stops at a "save your sign-in link" page; the sign-in link is a backup Your account can make, and existing links keep working. Needs migration 0008.
- The version in the footer sits on the line with Privacy and Source again, not on a third line of its own.
- The landing page shows the app: the example shelf, then finding what fits, planning a night, keeping score and joining without an account, each beside a small piece of the app with invented games. A visitor to a private instance sees the new hero.
- Signing in looks like the rest of the app: "Not signed in" leads with your sign-in link, a link's page says whose it is and which groups it opens, and after "Sign out everywhere" one button signs this device back in.
- Filters set under More show as chips in the filter strip that remove with a tap, and on a phone More is a sheet with "Show 11 games" at the bottom.
- The privacy page starts with a short version and has section links; the error page and admin sign-in are redone.
- Your groups shows each group as a card: its people in their colours, how many games, your role and the next game night. Join another group with a code right there.
- Joining tells the two ways in apart: "New to the group?" joins with your name, "Already in it on another device?" points to your sign-in link instead of joining twice. Signed in, it's one tap: "Join as Ada".
- After creating a group, a ready page shows the code and invite link to share, your sign-in link beside it ("Only for you"), then "Add your games".
- The personal link is now called the sign-in link everywhere, so it reads apart from the group's invite link.
- Dates are picked in the app instead of the browser's calendar popup. Planning a night shows the next five weeks with nights already planned marked, and the start time is one tap for 19:00, 19:30 or 20:00 ("Other…" for the rest). Logging a play offers today and the six days before, with "Earlier…" for a grid of weeks. Fields inside small labels show at full size again.
- A night's Where is now "Somewhere else" or "At someone's home", then "Whose?", like Play tonight's "Whose games".
- Going back to the shelf from a game returns to the same place in it, however far down you were.
- More filters opens with Owners as a row of people in their colours, so it's also the key to the coloured edge under each box. Screen readers now hear who owns each game on the shelf.
- Members 9 to 16 get the eight colours again with diagonal stripes, so two people no longer share a plain blue.
- Mechanics and Themes in More show in full unless folding would hide five or more.
- The shelf's count says what it leaves out by default ("Hiding 6 lent-out games and 32 expansions") with "Show them".
- Logging or editing a play is titled with the game and goes: who played, the result (Places, Scores or Co-op) and a scoresheet right under it; the date folds to "Played today · Change" beside the buttons.
- The plays page leads with a podium for the top three in their colours, then the plays as a timeline by night with each date said once; points and the export share one panel at the end.
- Dice lead with the dice, the total and the coin's last result; Roll and "Flip a coin" sit side by side under them, "Reset" goes back to one d6, and the dice to roll are always in view as slim steppers ("2d6", "d20"). The sheet keeps its height as you roll, keep, flip or reset.
- "Who goes first?" leads with the answer: the people in the draw, then the name in their colour once picked. Who's here folds into one line with "Change".
- The game page has two columns: the game, its rules and tutorials, and About on the left; who owns it and its plays in a side rail. On a phone the rules come right after the game, and the plays show the latest three with a link to the rest.

## 0.2.0 (2026-11-08)

**Upgrading:** no migration and no new settings.

- Play tonight: choose games by hand next to the random pulls, with no cap of three (D39).
- Play tonight: in a big room a pull is a spread of group sizes, "For 2 or 3", "For 4 or 5" and "For 6 or more", and "Starting a game?" sets the count for whoever's starting (D41).
- Play tonight: "Whose games" says whether everything the people here own counts or only one person's shelf, at their home (D40, D43).
- Play tonight: the results sit right under the pull button as compact rows with players, time, complexity and whose copy each is, and the page scrolls to them on a phone (D43).
- The Game night tab puts Play tonight and Plan a night side by side as two tabs on one panel; planning's button reads "Next: who's going".
- Redesigned as form panels: a night's page and planning, Wanted, Add games, the Group tab, `/admin` and `/me`.
- The version shows in the footer and on `/admin`.
- Fixed: after a deploy, a browser could keep an old copy of a group's catalog and show an error; the catalog's cache tag now includes the build.
- Fixed: the look settings on `/admin` scrolled sideways on phones.
- For developers: `pnpm db:sandbox` makes a writable local group with invented data and a sign-in link per member.
- Docs: SELF_HOSTING.md "Changing settings", for hosters on every platform including Docker.

## 0.1.0 (2026-11-07)

The first release, on the public demo since 2026-11-07 (commit `32fd16b`).

**Upgrading:** a new instance applies migrations 0001 to 0007 (SELF_HOSTING.md step 6).

- Joining with a code and a name: no email or password, a device that stays signed in, and a personal link for other devices.
- Groups with an owner, co-admins and members, a join code and invite link, and group settings.
- One shelf for the whole group, filtered by players (with BoardGameGeek's "best at"), time, complexity, mechanics, theme and owner.
- Game pages with rules and video links.
- Adding games through BoardGameGeek search or collection import, Wikidata search, a pasted list, or by hand.
- Wishlists and the Wanted view, and lending.
- Play tonight with who's here, fillers and split tables.
- Game nights: who's going, what they'll bring, and on the night, picking from what's there.
- A play log with a leaderboard and CSV export, who goes first, and dice.
- Themes, the instance admin page, and the public demo group.
- Hosting on Cloudflare Pages or Workers, in Docker, or on Vercel or Netlify.
