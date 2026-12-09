CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  started INTEGER NOT NULL,
  city TEXT,
  region TEXT,
  network TEXT
);
CREATE INDEX sessions_started ON sessions(started DESC);

CREATE TABLE visits (
  id TEXT PRIMARY KEY,
  browser TEXT NOT NULL,
  seen INTEGER NOT NULL
);
CREATE INDEX visits_seen ON visits(seen DESC);

CREATE TABLE totals (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  views INTEGER NOT NULL,
  alert_failures INTEGER NOT NULL DEFAULT 0
);
INSERT INTO totals (id, views) VALUES (1, 0);
CREATE TRIGGER count_visit AFTER INSERT ON visits
BEGIN
  UPDATE totals SET views = views + 1 WHERE id = 1;
END;
