ALTER TABLE waffo_checkouts ADD COLUMN session_created INTEGER NOT NULL DEFAULT 0 CHECK (session_created IN (0, 1));
