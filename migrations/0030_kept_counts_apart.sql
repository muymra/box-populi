-- Migration number: 0030 	 2026-11-29T08:27:53.844Z
-- Kept counts that don't all go stale at once (D90). Every play logged bumped `standings_version`
-- (0025), so the next "All time" view counted every play the group ever had again (about 58,000 rows
-- at the planned scale) and every member's kept play history was counted again on their profile (7,000
-- to 9,000 rows each). Nothing here changes what anyone sees.

-- Plays before this year change rarely, so their counts are kept under their own counter. "All time"
-- adds them to this year's (which the plays page and profiles already keep), and a past year is kept
-- under this counter alone. The triggers mirror 0025's and 0028's for plays dated before this year.
-- "This year" is taken a day early, `date('now', '+1 day', 'start of year')`, so on 31 December plays
-- of the closing year count as past too, whatever the clocks of the app and the database say.
ALTER TABLE groups ADD COLUMN past_standings_version INTEGER NOT NULL DEFAULT 0;
CREATE TRIGGER past_play_insert AFTER INSERT ON plays
WHEN new.played_on < date('now', '+1 day', 'start of year') BEGIN
  UPDATE groups SET past_standings_version = past_standings_version + 1 WHERE id = new.group_id;
END;
CREATE TRIGGER past_play_update AFTER UPDATE ON plays
WHEN old.played_on < date('now', '+1 day', 'start of year') OR new.played_on < date('now', '+1 day', 'start of year') BEGIN
  UPDATE groups SET past_standings_version = past_standings_version + 1 WHERE id IN (old.group_id, new.group_id);
END;
CREATE TRIGGER past_play_delete AFTER DELETE ON plays
WHEN old.played_on < date('now', '+1 day', 'start of year') BEGIN
  UPDATE groups SET past_standings_version = past_standings_version + 1 WHERE id = old.group_id;
END;
CREATE TRIGGER past_seat_insert AFTER INSERT ON play_players
WHEN (SELECT played_on FROM plays WHERE id = new.play_id) < date('now', '+1 day', 'start of year') BEGIN
  UPDATE groups SET past_standings_version = past_standings_version + 1 WHERE id = (SELECT group_id FROM plays WHERE id = new.play_id);
END;
CREATE TRIGGER past_seat_update AFTER UPDATE ON play_players
WHEN EXISTS (SELECT 1 FROM plays WHERE id IN (old.play_id, new.play_id) AND played_on < date('now', '+1 day', 'start of year')) BEGIN
  UPDATE groups SET past_standings_version = past_standings_version + 1
  WHERE id IN (SELECT group_id FROM plays WHERE id IN (old.play_id, new.play_id));
END;
CREATE TRIGGER past_seat_delete AFTER DELETE ON play_players
WHEN (SELECT played_on FROM plays WHERE id = old.play_id) < date('now', '+1 day', 'start of year') BEGIN
  UPDATE groups SET past_standings_version = past_standings_version + 1 WHERE id = (SELECT group_id FROM plays WHERE id = old.play_id);
END;
CREATE TRIGGER past_member_insert AFTER INSERT ON memberships BEGIN
  UPDATE groups SET past_standings_version = past_standings_version + 1 WHERE id = new.group_id;
END;
CREATE TRIGGER past_member_update AFTER UPDATE OF group_id, user_id ON memberships BEGIN
  UPDATE groups SET past_standings_version = past_standings_version + 1 WHERE id IN (old.group_id, new.group_id);
END;
CREATE TRIGGER past_member_delete AFTER DELETE ON memberships BEGIN
  UPDATE groups SET past_standings_version = past_standings_version + 1 WHERE id = old.group_id;
END;
CREATE TRIGGER past_by_complexity AFTER UPDATE OF points_by_complexity ON groups
WHEN old.points_by_complexity <> new.points_by_complexity BEGIN
  UPDATE groups SET past_standings_version = past_standings_version + 1 WHERE id = new.id;
END;
CREATE TRIGGER past_game_level AFTER UPDATE OF weight ON games
WHEN (CASE WHEN old.weight IS NULL OR old.weight < 1.5 THEN 1 WHEN old.weight < 2.5 THEN 2 WHEN old.weight < 3.5 THEN 3 WHEN old.weight < 4.5 THEN 4 ELSE 5 END)
  <> (CASE WHEN new.weight IS NULL OR new.weight < 1.5 THEN 1 WHEN new.weight < 2.5 THEN 2 WHEN new.weight < 3.5 THEN 3 WHEN new.weight < 4.5 THEN 4 ELSE 5 END) BEGIN
  UPDATE groups SET past_standings_version = past_standings_version + 1
  WHERE points_by_complexity = 1 AND id IN (SELECT group_id FROM plays WHERE game_id = new.id AND played_on < date('now', '+1 day', 'start of year'));
END;

-- A member's kept play history (plays_cache "outcomes <user id>") holds their plays with everyone's
-- seats and places in them, and nothing else, so it's kept under the member's own counter: bumped for
-- everyone in a play whose seats change, and when a play's date, co-op result, night or group does.
-- Points, levels and other members joining or leaving don't touch it.
ALTER TABLE memberships ADD COLUMN outcomes_version INTEGER NOT NULL DEFAULT 0;
-- Histories kept until now carry the group's counter, which the members' new ones could reach later and
-- pass a stale history as current. They go; each is counted again on its profile's next view.
DELETE FROM plays_cache WHERE key LIKE 'outcomes %';
CREATE TRIGGER outcomes_seat_insert AFTER INSERT ON play_players BEGIN
  UPDATE memberships SET outcomes_version = outcomes_version + 1
  WHERE group_id = (SELECT group_id FROM plays WHERE id = new.play_id)
    AND user_id IN (SELECT user_id FROM play_players WHERE play_id = new.play_id);
END;
CREATE TRIGGER outcomes_seat_update AFTER UPDATE ON play_players BEGIN
  UPDATE memberships SET outcomes_version = outcomes_version + 1
  WHERE group_id IN (SELECT group_id FROM plays WHERE id IN (old.play_id, new.play_id))
    AND user_id IN (SELECT user_id FROM play_players WHERE play_id IN (old.play_id, new.play_id) UNION SELECT old.user_id);
END;
CREATE TRIGGER outcomes_seat_delete AFTER DELETE ON play_players BEGIN
  UPDATE memberships SET outcomes_version = outcomes_version + 1
  WHERE group_id = (SELECT group_id FROM plays WHERE id = old.play_id)
    AND user_id IN (SELECT user_id FROM play_players WHERE play_id = old.play_id UNION SELECT old.user_id);
END;
CREATE TRIGGER outcomes_play_update AFTER UPDATE ON plays
WHEN old.played_on IS NOT new.played_on OR old.coop IS NOT new.coop OR old.night_id IS NOT new.night_id
  OR old.group_id IS NOT new.group_id OR old.created_at IS NOT new.created_at BEGIN
  UPDATE memberships SET outcomes_version = outcomes_version + 1
  WHERE group_id IN (old.group_id, new.group_id) AND user_id IN (SELECT user_id FROM play_players WHERE play_id = new.id);
END;
-- A membership's counter starts again at 0, so a history kept under an earlier membership goes with it.
CREATE TRIGGER outcomes_member_insert AFTER INSERT ON memberships BEGIN
  DELETE FROM plays_cache WHERE group_id = new.group_id AND key = 'outcomes ' || new.user_id;
END;
CREATE TRIGGER outcomes_member_delete AFTER DELETE ON memberships BEGIN
  DELETE FROM plays_cache WHERE group_id = old.group_id AND key = 'outcomes ' || old.user_id;
END;
