-- Nihility store. Idempotent: safe to run on every deploy.
CREATE TABLE IF NOT EXISTS profiles (
  id          text PRIMARY KEY,            -- sha256 of the visitor's key; the key itself is never stored
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS holdings (
  profile_id  text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  asset_id    integer NOT NULL,
  symbol      text NOT NULL,
  name        text NOT NULL,
  logo_url    text,
  added_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (profile_id, asset_id)
);

CREATE TABLE IF NOT EXISTS adoptions (
  profile_id   text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  thesis_id    integer NOT NULL,
  asset_id     integer NOT NULL,
  title        text NOT NULL,
  side         text NOT NULL,
  horizon      text,
  adopted_at   timestamptz NOT NULL DEFAULT now(),
  last_state   text NOT NULL DEFAULT 'live',   -- live | ended, as of the last read
  last_reason  text,                           -- end reason when ended
  last_end_at  timestamptz,
  checked_at   timestamptz,
  PRIMARY KEY (profile_id, thesis_id)
);
CREATE INDEX IF NOT EXISTS adoptions_thesis ON adoptions (thesis_id);

CREATE TABLE IF NOT EXISTS telegram_links (
  code        text PRIMARY KEY,
  profile_id  text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS telegram_chats (
  profile_id  text PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  chat_id     bigint NOT NULL,
  username    text,
  linked_at   timestamptz NOT NULL DEFAULT now()
);

-- Every reason end or reopen Nihility saw, from Centaur webhooks or the daily read.
CREATE TABLE IF NOT EXISTS events (
  id           text PRIMARY KEY,               -- webhook envelope id, or daily:<kind>:<thesis>:<day>
  source       text NOT NULL,                  -- webhook | daily
  kind         text NOT NULL,                  -- ended | reopened | created | test
  thesis_id    integer,
  asset_id     integer,
  title        text,
  side         text,
  end_reason   text,
  end_at       timestamptz,
  backer_count integer,
  adopted_by   integer NOT NULL DEFAULT 0,
  received_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS events_received ON events (received_at DESC);

CREATE TABLE IF NOT EXISTS snapshots (
  thesis_id    integer NOT NULL,
  day          date NOT NULL,
  state        text NOT NULL,
  status       text,
  importance   double precision,
  backer_count integer,
  PRIMARY KEY (thesis_id, day)
);

CREATE TABLE IF NOT EXISTS notifications (
  event_id    text NOT NULL,
  profile_id  text NOT NULL,
  sent_at     timestamptz NOT NULL DEFAULT now(),
  ok          boolean NOT NULL,
  error       text,
  PRIMARY KEY (event_id, profile_id)
);

CREATE TABLE IF NOT EXISTS runs (
  id          bigserial PRIMARY KEY,
  job         text NOT NULL,
  started_at  timestamptz NOT NULL DEFAULT now(),
  summary     jsonb
);

-- v2: early warnings, settings, own notes, followed traders
ALTER TABLE snapshots ADD COLUMN IF NOT EXISTS holders_on_side integer;

CREATE TABLE IF NOT EXISTS settings (
  profile_id     text PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  digest         text NOT NULL DEFAULT 'daily',   -- daily | weekly | off
  early_warnings boolean NOT NULL DEFAULT true,
  follow_moves   boolean NOT NULL DEFAULT true,
  updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notes (
  profile_id  text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  asset_id    integer NOT NULL,
  body        text NOT NULL,
  review_on   date,
  reminded_on date,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (profile_id, asset_id)
);

CREATE TABLE IF NOT EXISTS follows (
  profile_id   text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  trader_id    integer NOT NULL,
  trader_name  text NOT NULL,
  followed_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (profile_id, trader_id)
);
CREATE INDEX IF NOT EXISTS follows_trader ON follows (trader_id);

CREATE TABLE IF NOT EXISTS trader_cursor (
  trader_id   integer PRIMARY KEY,
  seen_until  timestamptz NOT NULL
);

-- v3: email alerts. One address per profile; nothing is sent until the link in the confirmation email is opened.
CREATE TABLE IF NOT EXISTS email_subs (
  profile_id       text PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  email            text NOT NULL,
  confirm_hash     text,
  confirm_sent_at  timestamptz,
  confirmed_at     timestamptz,
  unsub_token      text NOT NULL UNIQUE,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS email_subs_confirm ON email_subs (confirm_hash);

-- v4: holders choose when they hear. Ends and reopens stay instant; everything else waits for the
-- holder's own hour and goes out as one round-up, and only when there is something new in it.
ALTER TABLE settings ADD COLUMN IF NOT EXISTS digest_hour smallint NOT NULL DEFAULT 9;
ALTER TABLE settings ADD COLUMN IF NOT EXISTS tz text NOT NULL DEFAULT 'UTC';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS last_roundup_on date;
ALTER TABLE settings ALTER COLUMN digest SET DEFAULT 'changes';
UPDATE settings SET digest = 'changes' WHERE digest = 'daily';

ALTER TABLE adoptions ADD COLUMN IF NOT EXISTS seen_state text;
ALTER TABLE adoptions ADD COLUMN IF NOT EXISTS seen_backers integer;
ALTER TABLE adoptions ADD COLUMN IF NOT EXISTS seen_holding integer;

CREATE TABLE IF NOT EXISTS pending (
  profile_id  text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  key         text NOT NULL,
  kind        text NOT NULL,           -- warning | move | reminder
  line        text NOT NULL,           -- one Telegram-HTML line for the round-up
  created_at  timestamptz NOT NULL DEFAULT now(),
  sent_at     timestamptz,
  PRIMARY KEY (profile_id, key)
);
CREATE INDEX IF NOT EXISTS pending_unsent ON pending (profile_id) WHERE sent_at IS NULL;

-- v5: Centaur's last good answer per read, served when Centaur refuses, rate-limits or fails
CREATE TABLE IF NOT EXISTS centaur_cache (
  id          text PRIMARY KEY,        -- path and sorted query, never the key
  data        jsonb NOT NULL,
  fetched_at  timestamptz NOT NULL DEFAULT now()
);

-- v6: one rating per holder, target and day, so a tap cannot flood Centaur's feedback
CREATE TABLE IF NOT EXISTS feedback_sent (
  profile_id  text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  target      text NOT NULL,           -- thesis:<id> or asset:<id>
  day         date NOT NULL,
  PRIMARY KEY (profile_id, target, day)
);
