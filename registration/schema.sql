BEGIN;
CREATE TABLE IF NOT EXISTS members (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 full_name text NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 120),
 email text NOT NULL UNIQUE CHECK (email = lower(email) AND char_length(email) <= 254),
 phone text NOT NULL CHECK (phone ~ '^\+[1-9][0-9]{7,14}$'),
 status text NOT NULL DEFAULT 'pending_verification' CHECK (status IN ('pending_verification','active','disabled')),
 email_verified_at timestamptz,
 consent_at timestamptz NOT NULL DEFAULT now(),
 consent_version text NOT NULL DEFAULT 'registration-v1',
 source text NOT NULL DEFAULT 'community_migration',
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS members_created_at_idx ON members(created_at DESC);
CREATE TABLE IF NOT EXISTS notification_outbox (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 member_id bigint NOT NULL REFERENCES members(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK(kind IN ('owner','member')),
 attempts integer NOT NULL DEFAULT 0,
 next_attempt_at timestamptz NOT NULL DEFAULT now(),
 sent_at timestamptz,
 UNIQUE(member_id,kind)
);
CREATE TABLE IF NOT EXISTS member_codes(member_id bigint PRIMARY KEY REFERENCES members(id) ON DELETE CASCADE,challenge text NOT NULL,code_hash text NOT NULL,expires_at timestamptz NOT NULL,issued_at timestamptz NOT NULL DEFAULT now(),attempts integer NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS member_sessions(token_hash text PRIMARY KEY,member_id bigint NOT NULL REFERENCES members(id) ON DELETE CASCADE,expires_at timestamptz NOT NULL);
ALTER TABLE members ADD COLUMN IF NOT EXISTS bio text NOT NULL DEFAULT '';
ALTER TABLE members ADD COLUMN IF NOT EXISTS city text NOT NULL DEFAULT '';
ALTER TABLE members ADD COLUMN IF NOT EXISTS interests text NOT NULL DEFAULT '';
ALTER TABLE members ADD COLUMN IF NOT EXISTS personal_message text NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS member_photos(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,member_id bigint NOT NULL REFERENCES members(id) ON DELETE CASCADE,kind text NOT NULL CHECK(kind IN ('avatar','cover','gallery')),image bytea NOT NULL CHECK(octet_length(image)<=2097152),updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS member_photos_member_idx ON member_photos(member_id);
CREATE UNIQUE INDEX IF NOT EXISTS member_photos_single_idx ON member_photos(member_id,kind) WHERE kind IN ('avatar','cover');
CREATE TABLE IF NOT EXISTS community_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 title text NOT NULL CHECK(char_length(title) BETWEEN 2 AND 120),
 event_date date NOT NULL, event_time time NOT NULL,
 location text NOT NULL CHECK(char_length(location) BETWEEN 1 AND 180),
 description text NOT NULL DEFAULT '' CHECK(char_length(description)<=800),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS community_events_date_idx ON community_events(event_date,event_time);
ALTER TABLE community_events ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'Other' CHECK(category IN ('Brunch','Social','Wellness','Workshop','Outdoor','Other'));
ALTER TABLE community_events ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'private' CHECK(visibility IN ('private','public'));
ALTER TABLE community_events ADD COLUMN IF NOT EXISTS published boolean NOT NULL DEFAULT true;
ALTER TABLE community_events ADD COLUMN IF NOT EXISTS cover bytea CHECK(octet_length(cover)<=2097152);
ALTER TABLE community_events ADD COLUMN IF NOT EXISTS capacity integer CHECK(capacity BETWEEN 1 AND 10000);
COMMIT;
