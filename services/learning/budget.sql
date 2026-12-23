CREATE TABLE IF NOT EXISTS requests (
    day TEXT PRIMARY KEY,
    used INTEGER NOT NULL CHECK (used >= 0),
    reserved_cents INTEGER NOT NULL DEFAULT 0 CHECK (reserved_cents >= 0)
);
