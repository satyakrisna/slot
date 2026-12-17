CREATE TABLE IF NOT EXISTS fortune_players (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 auth_subject text UNIQUE,
 guest_hash text UNIQUE,
 guest_expires timestamptz,
 name text NOT NULL DEFAULT 'Wanderer',
 room_id uuid,
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK (auth_subject IS NOT NULL OR guest_hash IS NOT NULL)
);
CREATE TABLE IF NOT EXISTS fortune_rooms (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 code text NOT NULL UNIQUE,
 host_id uuid NOT NULL REFERENCES fortune_players(id),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS fortune_room_members (
 room_id uuid NOT NULL REFERENCES fortune_rooms(id),
 player_id uuid NOT NULL REFERENCES fortune_players(id),
 joined_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(room_id,player_id)
);
CREATE TABLE IF NOT EXISTS fortune_rounds (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 player_id uuid NOT NULL REFERENCES fortune_players(id),
 room_id uuid REFERENCES fortune_rooms(id),
 turns integer NOT NULL DEFAULT 0 CHECK (turns BETWEEN 0 AND 10),
 score integer NOT NULL DEFAULT 0 CHECK (score>=0),
 created_at timestamptz NOT NULL DEFAULT now(),
 completed_at timestamptz,
 rules_version integer NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX IF NOT EXISTS fortune_one_active ON fortune_rounds(player_id) WHERE completed_at IS NULL;
CREATE TABLE IF NOT EXISTS fortune_spins (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 round_id uuid NOT NULL REFERENCES fortune_rounds(id),
 turn integer NOT NULL CHECK (turn BETWEEN 1 AND 10),
 request_id uuid NOT NULL,
 grid text[] NOT NULL CHECK (cardinality(grid)=9),
 points integer NOT NULL CHECK(points>=0),
 match text NOT NULL CHECK(match IN ('none','pair','triple')),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(round_id,turn),
 UNIQUE(round_id,request_id)
);
CREATE TABLE IF NOT EXISTS fortune_artifacts (
 player_id uuid NOT NULL REFERENCES fortune_players(id),
 symbol text NOT NULL CHECK(symbol IN ('moon','feather','orb','relic','crystal','seal')),
 first_discovered_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(player_id,symbol)
);
CREATE INDEX IF NOT EXISTS fortune_rounds_room_idx ON fortune_rounds(room_id,score DESC) WHERE completed_at IS NOT NULL AND turns=10;
CREATE INDEX IF NOT EXISTS fortune_rounds_player_idx ON fortune_rounds(player_id,created_at DESC);
