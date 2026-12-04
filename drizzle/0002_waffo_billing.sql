ALTER TABLE accounts ADD COLUMN billing_order_id TEXT;
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN billing_paid_until INTEGER;
--> statement-breakpoint
CREATE TABLE waffo_checkouts (
  id TEXT PRIMARY KEY NOT NULL,
  google_key TEXT NOT NULL REFERENCES accounts (google_key),
  store_id TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('test', 'prod')),
  tier TEXT NOT NULL CHECK (tier IN ('plus', 'pro')),
  product_id TEXT NOT NULL,
  resumable_until INTEGER NOT NULL,
  blocked_until INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX waffo_checkouts_account ON waffo_checkouts (google_key, store_id, mode, blocked_until);
--> statement-breakpoint
CREATE TABLE waffo_orders (
  order_id TEXT PRIMARY KEY NOT NULL,
  checkout_id TEXT NOT NULL UNIQUE REFERENCES waffo_checkouts (id),
  google_key TEXT NOT NULL REFERENCES accounts (google_key),
  tier TEXT NOT NULL CHECK (tier IN ('plus', 'pro')),
  started_at INTEGER NOT NULL,
  paid_until INTEGER NOT NULL,
  terminated INTEGER NOT NULL CHECK (terminated IN (0, 1))
);
--> statement-breakpoint
CREATE INDEX waffo_orders_account ON waffo_orders (google_key, terminated, paid_until);
--> statement-breakpoint
CREATE TABLE waffo_events (
  store_id TEXT NOT NULL,
  mode TEXT NOT NULL,
  event_type TEXT NOT NULL,
  event_id TEXT NOT NULL,
  delivery_id TEXT NOT NULL,
  PRIMARY KEY (store_id, mode, event_type, event_id)
);
