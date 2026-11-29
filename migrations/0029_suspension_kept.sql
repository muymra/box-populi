-- Migration number: 0029 	 2026-11-29T08:25:00.308Z
-- A suspension outlasts leaving (D90). Leaving deleted the membership, which was the only record of a
-- suspension (D79), so a suspended member could leave, open the group's link and come back as a full
-- member. Now leaving or being removed while suspended keeps the suspension here, and joining the
-- group again puts it back on the new membership, note and all, and deletes it from here. Deleted with
-- the group and with the person's account; `suspended_by` is emptied when the suspender's account goes.
CREATE TABLE kept_suspensions (
  group_id       TEXT NOT NULL REFERENCES groups(id),
  user_id        TEXT NOT NULL REFERENCES users(id),
  suspended_at   INTEGER NOT NULL,
  suspended_by   TEXT REFERENCES users(id),
  suspended_note TEXT CHECK (length(suspended_note) <= 200),
  PRIMARY KEY (group_id, user_id)
);
