-- Readiness check report requests, anonymous sent counter, and moderated Research Lab posts.
-- Does not modify existing requests or rate_limits tables.

CREATE TABLE IF NOT EXISTS report_requests (
  id           TEXT PRIMARY KEY,
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  email        TEXT NOT NULL,
  first_name   TEXT,
  company      TEXT,
  answers      TEXT NOT NULL,
  level        TEXT NOT NULL,
  scores_json  TEXT NOT NULL CHECK (json_valid(scores_json)),
  biggest_gap  TEXT NOT NULL,
  subject      TEXT NOT NULL,
  html         TEXT NOT NULL,
  text         TEXT NOT NULL,
  consent_text TEXT NOT NULL,
  status       TEXT NOT NULL DEFAULT 'pending',
  sent_at      TEXT
);

CREATE INDEX IF NOT EXISTS idx_report_requests_status_created ON report_requests (status, created_at);

-- Anonymous counter kept after a report email is sent and its row is deleted from report_requests.
CREATE TABLE IF NOT EXISTS report_stats (
  id         INTEGER PRIMARY KEY CHECK (id = 1),
  sent_count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT
);

INSERT OR IGNORE INTO report_stats (id, sent_count) VALUES (1, 0);

-- Research Lab opt-in public board posts. Questions are never stored unless the visitor chooses to publish.
-- Public board reads only rows with status = 'approved'.
CREATE TABLE IF NOT EXISTS lab_posts (
  id          TEXT PRIMARY KEY,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  question    TEXT NOT NULL,
  in_scope    INTEGER NOT NULL DEFAULT 1,
  answer      TEXT NOT NULL,
  steps_json  TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(steps_json)),
  cites_json  TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(cites_json)),
  model       TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected'))
);

CREATE INDEX IF NOT EXISTS idx_lab_posts_status_created ON lab_posts (status, created_at);
