-- Migration number: 0032 	 2026-11-29T08:34:02.260Z
-- When each game was last played here and who has it as a favourite, served apart from the shelf's
-- catalog (D90). Both were in the catalog, so every play logged and every heart bumped catalog_version,
-- and every member's next shelf, Play tonight or night page downloaded the whole catalog again (about
-- 150 KB compressed at the planned scale) and some server instance built it again (about 15,000 rows).
-- Now they bump this counter, the ETag of /api/g/<id>/marks, a few kilobytes. Triggers keep it,
-- whichever code writes: a play logged, moved or deleted, a heart given or taken back, a merge, someone
-- joining or leaving.
ALTER TABLE groups ADD COLUMN marks_version INTEGER NOT NULL DEFAULT 0;
CREATE TRIGGER marks_play_insert AFTER INSERT ON plays BEGIN
  UPDATE groups SET marks_version = marks_version + 1 WHERE id = new.group_id;
END;
CREATE TRIGGER marks_play_update AFTER UPDATE OF game_id, played_on, group_id ON plays
WHEN old.game_id IS NOT new.game_id OR old.played_on IS NOT new.played_on OR old.group_id IS NOT new.group_id BEGIN
  UPDATE groups SET marks_version = marks_version + 1 WHERE id IN (old.group_id, new.group_id);
END;
CREATE TRIGGER marks_play_delete AFTER DELETE ON plays BEGIN
  UPDATE groups SET marks_version = marks_version + 1 WHERE id = old.group_id;
END;
CREATE TRIGGER marks_favourite_insert AFTER INSERT ON favourites BEGIN
  UPDATE groups SET marks_version = marks_version + 1 WHERE id IN (SELECT group_id FROM memberships WHERE user_id = new.user_id);
END;
CREATE TRIGGER marks_favourite_update AFTER UPDATE ON favourites BEGIN
  UPDATE groups SET marks_version = marks_version + 1 WHERE id IN (SELECT group_id FROM memberships WHERE user_id IN (old.user_id, new.user_id));
END;
CREATE TRIGGER marks_favourite_delete AFTER DELETE ON favourites BEGIN
  UPDATE groups SET marks_version = marks_version + 1 WHERE id IN (SELECT group_id FROM memberships WHERE user_id = old.user_id);
END;
CREATE TRIGGER marks_member_insert AFTER INSERT ON memberships BEGIN
  UPDATE groups SET marks_version = marks_version + 1 WHERE id = new.group_id;
END;
CREATE TRIGGER marks_member_update AFTER UPDATE OF group_id, user_id ON memberships BEGIN
  UPDATE groups SET marks_version = marks_version + 1 WHERE id IN (old.group_id, new.group_id);
END;
CREATE TRIGGER marks_member_delete AFTER DELETE ON memberships BEGIN
  UPDATE groups SET marks_version = marks_version + 1 WHERE id = old.group_id;
END;
