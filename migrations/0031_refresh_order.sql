-- Migration number: 0031 	 2026-11-29T08:32:00.087Z
-- BGG's games in the order their details were fetched (D90), for the 30-day refresh (D80): it walks the
-- oldest first and keeps those in the group, about 150 rows for a big shelf, where gathering the group's
-- games read about 19,000 rows at the planned scale, once for every 20 games it refreshed. The same
-- conditions as the refresh query, so `INDEXED BY` can name it (SQLite here passes partial indexes over).
CREATE INDEX games_refresh_order ON games(fetched_at, id)
  WHERE source = 'bgg' AND is_manual = 0 AND bgg_id IS NOT NULL AND fetched_at IS NOT NULL;
