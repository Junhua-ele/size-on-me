ALTER TABLE accounts ADD COLUMN free_try_on_used INTEGER NOT NULL DEFAULT 0 CHECK (free_try_on_used IN (0, 1));
--> statement-breakpoint
CREATE TABLE try_on_jobs (
  id TEXT PRIMARY KEY NOT NULL,
  google_key TEXT NOT NULL REFERENCES accounts (google_key),
  cost INTEGER NOT NULL CHECK (cost IN (1, 2)),
  source TEXT NOT NULL CHECK (source IN ('free', 'paid')),
  billing_order_id TEXT,
  billing_paid_until INTEGER,
  started_at INTEGER NOT NULL,
  state TEXT NOT NULL DEFAULT 'reserved' CHECK (state IN ('reserved', 'complete', 'refunded'))
);
--> statement-breakpoint
CREATE INDEX try_on_jobs_by_account ON try_on_jobs (google_key, started_at);
--> statement-breakpoint
CREATE INDEX try_on_jobs_by_time ON try_on_jobs (started_at);
--> statement-breakpoint
CREATE UNIQUE INDEX try_on_one_running ON try_on_jobs (google_key) WHERE state = 'reserved';
--> statement-breakpoint
CREATE TRIGGER try_on_reserve AFTER INSERT ON try_on_jobs BEGIN
  UPDATE accounts SET
    free_try_on_used = CASE WHEN NEW.source = 'free' THEN 1 ELSE free_try_on_used END,
    remaining_uses = remaining_uses - CASE WHEN NEW.source = 'paid' THEN NEW.cost ELSE 0 END
  WHERE google_key = NEW.google_key;
END;
--> statement-breakpoint
CREATE TRIGGER try_on_refund AFTER UPDATE OF state ON try_on_jobs
WHEN OLD.state = 'reserved' AND NEW.state = 'refunded' BEGIN
  UPDATE accounts SET
    free_try_on_used = CASE WHEN NEW.source = 'free' THEN 0 ELSE free_try_on_used END,
    remaining_uses = remaining_uses + CASE WHEN NEW.source = 'paid'
      AND billing_order_id = NEW.billing_order_id AND billing_paid_until = NEW.billing_paid_until THEN NEW.cost ELSE 0 END
  WHERE google_key = NEW.google_key;
END;
