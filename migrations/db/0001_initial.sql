CREATE TABLE sources (
  source TEXT PRIMARY KEY,
  lastAttempt TEXT,
  lastSuccess TEXT,
  count INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  etag TEXT,
  modified TEXT
);

CREATE TABLE jobs (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL REFERENCES sources(source),
  company TEXT NOT NULL,
  title TEXT NOT NULL,
  city TEXT NOT NULL,
  url TEXT NOT NULL UNIQUE CHECK(url LIKE 'https://%'),
  firstSeen TEXT NOT NULL,
  lastSeen TEXT NOT NULL,
  misses INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE checks (
  host TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  ts TEXT NOT NULL
);

CREATE TABLE monitor (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  ts TEXT NOT NULL
);

CREATE TABLE registry (
  id INTEGER PRIMARY KEY CHECK(id BETWEEN 1 AND 142),
  name TEXT NOT NULL,
  url TEXT NOT NULL UNIQUE,
  source TEXT NOT NULL,
  method TEXT NOT NULL,
  status TEXT NOT NULL,
  reason TEXT,
  lastCheck TEXT,
  lastSuccess TEXT,
  nextCheck TEXT,
  cursor INTEGER DEFAULT 0,
  periodHours INTEGER DEFAULT 12
);

CREATE TABLE details (
  source TEXT NOT NULL,
  url TEXT NOT NULL PRIMARY KEY,
  discovered TEXT NOT NULL,
  nextCheck TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'pending',
  reason TEXT,
  attempts INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE evidence (
  id TEXT PRIMARY KEY,
  verifiedAt TEXT NOT NULL,
  postedAt TEXT,
  expiresAt TEXT,
  skills TEXT NOT NULL DEFAULT '[]',
  basis TEXT NOT NULL,
  workMode TEXT
);

CREATE TABLE job_facts (
  id TEXT PRIMARY KEY REFERENCES jobs(id),
  capturedAt TEXT NOT NULL,
  facts TEXT NOT NULL CHECK(json_valid(facts))
);

CREATE INDEX jobs_source ON jobs(source,misses);

CREATE INDEX registry_due ON registry(nextCheck,status);

CREATE INDEX details_due ON details(source,nextCheck);
