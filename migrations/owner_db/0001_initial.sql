CREATE TABLE kc_owner_auth (
  id INTEGER PRIMARY KEY CHECK(id=1),
  setup_hash TEXT,
  expires_at INTEGER,
  salt TEXT,
  verifier TEXT,
  epoch INTEGER NOT NULL DEFAULT 1,
  kdf_version INTEGER NOT NULL DEFAULT 1,
  changed_at INTEGER NOT NULL DEFAULT (unixepoch()),
  CHECK((salt IS NULL AND verifier IS NULL AND setup_hash IS NOT NULL AND expires_at IS NOT NULL) OR (salt IS NOT NULL AND verifier IS NOT NULL AND setup_hash IS NULL AND expires_at IS NULL))
);
