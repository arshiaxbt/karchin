CREATE TABLE snapshots (
  day TEXT NOT NULL,
  source TEXT NOT NULL,
  ts TEXT NOT NULL,
  payload TEXT NOT NULL CHECK(json_valid(payload)),PRIMARY KEY(day,source)
);

CREATE TABLE metadata (
  day TEXT PRIMARY KEY,
  ts TEXT NOT NULL,
  registry TEXT NOT NULL CHECK(json_valid(registry)),
  evidence TEXT NOT NULL CHECK(json_valid(evidence)),
  ddl TEXT NOT NULL
);

CREATE TABLE facts_archive (
  day TEXT PRIMARY KEY,
  ts TEXT NOT NULL,
  payload TEXT NOT NULL CHECK(json_valid(payload))
);
