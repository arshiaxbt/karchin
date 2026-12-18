-- Keep publisher policy joins and recurring market scans bounded.
CREATE INDEX IF NOT EXISTS registry_source_policy ON registry(source,method,status);
CREATE INDEX IF NOT EXISTS registry_market_due ON registry(method,nextCheck);
CREATE INDEX IF NOT EXISTS details_source_state ON details(source,state);
CREATE INDEX IF NOT EXISTS jobs_fresh ON jobs(misses,lastSeen DESC,id);
CREATE INDEX IF NOT EXISTS details_next_source ON details(nextCheck,source);
