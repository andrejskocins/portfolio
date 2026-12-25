-- Safe to run more than once.
CREATE TABLE IF NOT EXISTS entries (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT    NOT NULL,
  message    TEXT    NOT NULL,
  avatar     TEXT,
  approved   INTEGER NOT NULL DEFAULT 0 CHECK (approved IN (0, 1)),
  created_at INTEGER NOT NULL            -- milliseconds since 1970
);
CREATE INDEX IF NOT EXISTS entries_by_status ON entries (approved, id);

-- Spam limit only. The key is a salted hash that changes every hour, never an IP address.
CREATE TABLE IF NOT EXISTS rate_limits (
  ip_hash    TEXT    PRIMARY KEY,
  hits       INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS rate_limits_by_expiry ON rate_limits (expires_at);
