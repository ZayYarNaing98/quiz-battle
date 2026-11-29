-- Saved quizzes. The edit key itself is never stored, only its SHA-256 hash.
CREATE TABLE quizzes (
  id            TEXT PRIMARY KEY,
  edit_key_hash TEXT NOT NULL,
  title         TEXT NOT NULL,
  data          TEXT NOT NULL,
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL
);
