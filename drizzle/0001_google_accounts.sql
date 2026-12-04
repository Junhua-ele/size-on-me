CREATE TABLE IF NOT EXISTS accounts (
  google_key TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL,
  is_subscribed INTEGER NOT NULL DEFAULT 0 CHECK (is_subscribed IN (0, 1)),
  subscription_tier TEXT NOT NULL DEFAULT 'free' CHECK (length(subscription_tier) BETWEEN 1 AND 32),
  remaining_uses INTEGER NOT NULL DEFAULT 0 CHECK (typeof(remaining_uses) = 'integer' AND remaining_uses >= 0)
);
