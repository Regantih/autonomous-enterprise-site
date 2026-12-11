-- Speaking, advisory ('consultation') and media requests submitted from the site, plus
-- 'conversation' leads from the Talk to the Book guide (details: {role, maturity, goal, summary}).
-- For media requests, `organization` holds the outlet.
CREATE TABLE IF NOT EXISTS requests (
  id           TEXT PRIMARY KEY,
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  type         TEXT NOT NULL CHECK (type IN ('speaking', 'consultation', 'media', 'conversation')),
  name         TEXT NOT NULL,
  email        TEXT NOT NULL,
  organization TEXT NOT NULL,
  role         TEXT,
  details      TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(details)),
  status       TEXT NOT NULL DEFAULT 'new'
);

CREATE INDEX IF NOT EXISTS idx_requests_created_at ON requests (created_at);
CREATE INDEX IF NOT EXISTS idx_requests_status ON requests (status);

-- Short-lived rate-limit log. Stores a salted SHA-256 of the client IP, never the raw IP.
-- Rows older than one hour are deleted on each submission.
CREATE TABLE IF NOT EXISTS rate_limits (
  key        TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_limits_key_time ON rate_limits (key, created_at);

-- Readiness check emailed-report queue. Rows are deleted immediately after the email is sent,
-- keeping only the anonymous count in report_stats.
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

CREATE TABLE IF NOT EXISTS report_stats (
  id         INTEGER PRIMARY KEY CHECK (id = 1),
  sent_count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT
);

INSERT OR IGNORE INTO report_stats (id, sent_count) VALUES (1, 0);

-- Research Lab opt-in public board posts. Public board reads only status = 'approved'.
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
