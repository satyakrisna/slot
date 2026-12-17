-- V3: free-only refilling spin bank, deterministic rewards, spendable virtual points.
-- Existing rounds, points, artifact discoveries and V1/V2 functions remain intact.
ALTER TABLE fortune_players ADD COLUMN IF NOT EXISTS spin_balance integer NOT NULL DEFAULT 12 CHECK(spin_balance BETWEEN 0 AND 24);
ALTER TABLE fortune_players ADD COLUMN IF NOT EXISTS spin_refill_anchor timestamptz;
ALTER TABLE fortune_players ADD COLUMN IF NOT EXISTS free_refill_claimed_at timestamptz;
ALTER TABLE fortune_players ADD COLUMN IF NOT EXISTS combo_streak integer NOT NULL DEFAULT 0 CHECK(combo_streak>=0);
ALTER TABLE fortune_players ADD COLUMN IF NOT EXISTS spent_points integer NOT NULL DEFAULT 0 CHECK(spent_points>=0);
ALTER TABLE fortune_players ADD COLUMN IF NOT EXISTS lucky_charm boolean NOT NULL DEFAULT false;
ALTER TABLE fortune_spins ADD COLUMN IF NOT EXISTS base_points integer CHECK(base_points>=0);
ALTER TABLE fortune_spins ADD COLUMN IF NOT EXISTS combo_streak integer NOT NULL DEFAULT 0 CHECK(combo_streak>=0);
ALTER TABLE fortune_spins ADD COLUMN IF NOT EXISTS combo_multiplier integer NOT NULL DEFAULT 1 CHECK(combo_multiplier BETWEEN 1 AND 3);
ALTER TABLE fortune_spins ADD COLUMN IF NOT EXISTS spin_reward integer NOT NULL DEFAULT 0 CHECK(spin_reward BETWEEN 0 AND 2);
ALTER TABLE fortune_spins ADD COLUMN IF NOT EXISTS achievement_reward integer NOT NULL DEFAULT 0 CHECK(achievement_reward>=0);
ALTER TABLE fortune_spins ADD COLUMN IF NOT EXISTS unlocked_achievements text[] NOT NULL DEFAULT '{}';
ALTER TABLE fortune_spins ADD COLUMN IF NOT EXISTS charm_used boolean NOT NULL DEFAULT false;
ALTER TABLE fortune_spins ADD COLUMN IF NOT EXISTS charm_rerolled boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS fortune_achievement_grants (
 player_id uuid NOT NULL REFERENCES fortune_players(id),
 achievement_id text NOT NULL,
 granted_spins integer NOT NULL DEFAULT 0 CHECK(granted_spins BETWEEN 0 AND 2),
 unlocked_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(player_id,achievement_id)
);
CREATE TABLE IF NOT EXISTS fortune_bank_purchases (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 player_id uuid NOT NULL REFERENCES fortune_players(id),
 request_id uuid NOT NULL,
 item text NOT NULL CHECK(item IN ('spins','luckyCharm')),
 cost integer NOT NULL CHECK(cost>0),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(player_id,request_id)
);
CREATE INDEX IF NOT EXISTS fortune_spins_request_idx ON fortune_spins(request_id);
ALTER TABLE fortune_rounds ALTER COLUMN rules_version SET DEFAULT 3;

-- Date arithmetic is wholly server-side. The clock runs only while below the regular
-- refill capacity; it cannot stockpile elapsed time while the bank is already full.
CREATE OR REPLACE FUNCTION fortune_refresh_bank(p_player uuid)
RETURNS fortune_players LANGUAGE plpgsql AS $$
DECLARE p fortune_players; t timestamptz:=clock_timestamp(); anchor timestamptz; b integer; increments integer;
BEGIN
 SELECT * INTO p FROM fortune_players WHERE id=p_player FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Player not found'; END IF;
 b:=p.spin_balance; anchor:=p.spin_refill_anchor;
 IF b>=12 THEN anchor:=NULL;
 ELSIF anchor IS NULL OR anchor>t THEN anchor:=t;
 ELSE
  increments:=GREATEST(0,FLOOR(EXTRACT(EPOCH FROM (t-anchor))/180))::integer;
  b:=LEAST(12,b+increments);
  IF b>=12 THEN anchor:=NULL; ELSIF increments>0 THEN anchor:=anchor+increments*interval '3 minutes'; END IF;
 END IF;
 IF b IS DISTINCT FROM p.spin_balance OR anchor IS DISTINCT FROM p.spin_refill_anchor THEN
  UPDATE fortune_players SET spin_balance=b,spin_refill_anchor=anchor WHERE id=p_player RETURNING * INTO p;
 END IF;
 RETURN p;
END $$;

-- Keep IDs aligned with lib/rules.mjs; existing achievements remain unlocked.
-- Base amounts classify outcomes; multiplied points affect lifetime/round totals only.
CREATE OR REPLACE FUNCTION fortune_achievements_v3(p_player uuid)
RETURNS text[] LANGUAGE sql STABLE AS $$
 WITH rounds AS (
  SELECT COALESCE(SUM(score),0) points,COUNT(*) FILTER(WHERE completed_at IS NOT NULL AND turns=10+bonus_turns) completed
  FROM fortune_rounds WHERE player_id=p_player
 ), spins AS (
  SELECT COUNT(*) FILTER(WHERE s.match='triple') triples,
   COUNT(*) FILTER(WHERE s.match='triple' AND COALESCE(s.base_points,s.points) IN (500,750)) ultras,
   COUNT(*) FILTER(WHERE s.match='triple' AND COALESCE(s.base_points,s.points)=1000) jackpots,
   COALESCE(SUM(s.bonus_awarded+s.spin_reward),0) bonuses
  FROM fortune_spins s JOIN fortune_rounds r ON r.id=s.round_id WHERE r.player_id=p_player
 ), artifacts AS (SELECT COUNT(*) found FROM fortune_artifacts WHERE player_id=p_player)
 SELECT ARRAY_REMOVE(ARRAY[
  CASE WHEN rounds.points>=25 THEN 'first-match' END,
  CASE WHEN spins.triples>=1 THEN 'triple' END,
  CASE WHEN spins.ultras>=1 THEN 'ultra' END,
  CASE WHEN spins.jackpots>=1 THEN 'rampage' END,
  CASE WHEN rounds.completed>=1 THEN 'round' END,
  CASE WHEN spins.bonuses>=1 THEN 'bonus' END,
  CASE WHEN artifacts.found>=6 THEN 'collection' END,
  CASE WHEN rounds.points>=1000 THEN 'thousand' END
 ],NULL::text) FROM rounds,spins,artifacts;
$$;

-- Backfill prior unlocks with a zero grant: achievements earned before the spin-bank
-- system still count and cannot be farmed again. All players instead start at 12 spins.
INSERT INTO fortune_achievement_grants(player_id,achievement_id,granted_spins)
SELECT p.id,a,0 FROM fortune_players p CROSS JOIN LATERAL unnest(fortune_achievements_v3(p.id)) AS a
ON CONFLICT DO NOTHING;

-- Spin request IDs are checked across all of the player's rounds. The player row lock
-- serializes requests, balance changes, reward creation, and optional Lucky Charm use.
-- Both first and replacement grids are generated independently by the API, never client-side.
CREATE OR REPLACE FUNCTION fortune_spin_v3(p_player uuid,p_request uuid,p_grid text[],p_retry_grid text[])
RETURNS fortune_spins LANGUAGE plpgsql AS $$
DECLARE
 p fortune_players; r fortune_rounds; s fortune_spins; a text; b text; c text; v_grid text[]:=p_grid;
 v_base integer; v_points integer; v_match text; v_reward integer:=0; v_streak integer; v_multiplier integer;
 bank integer; anchor timestamptz; ach_reward integer:=0; new_ach text[]:='{}'; ach text; n integer;
 charm_used boolean; charm_rerolled boolean:=false;
BEGIN
 p:=fortune_refresh_bank(p_player);
 SELECT fs.* INTO s FROM fortune_spins fs JOIN fortune_rounds fr ON fr.id=fs.round_id WHERE fr.player_id=p_player AND fs.request_id=p_request ORDER BY fs.created_at DESC LIMIT 1;
 IF FOUND THEN RETURN s; END IF;
 IF p.spin_balance<1 THEN RAISE EXCEPTION 'No spins available'; END IF;
 IF cardinality(p_grid) IS DISTINCT FROM 9 OR NOT (p_grid <@ ARRAY['moon','feather','orb','relic','crystal','seal'])
   OR cardinality(p_retry_grid) IS DISTINCT FROM 9 OR NOT (p_retry_grid <@ ARRAY['moon','feather','orb','relic','crystal','seal']) THEN RAISE EXCEPTION 'Invalid grid'; END IF;
 SELECT * INTO r FROM fortune_rounds WHERE player_id=p_player AND completed_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN
  INSERT INTO fortune_rounds(player_id,room_id,rules_version) VALUES(p_player,p.room_id,3) RETURNING * INTO r;
 END IF;
 IF r.turns>=10+r.bonus_turns THEN RAISE EXCEPTION 'Round complete'; END IF;
 charm_used:=p.lucky_charm;
 a:=v_grid[4]; b:=v_grid[5]; c:=v_grid[6];
 IF charm_used AND a<>b AND b<>c AND a<>c THEN
  -- Lucky Charm protects against an initial no-match by rerolling only that payline.
  v_grid[4]:=p_retry_grid[4]; v_grid[5]:=p_retry_grid[5]; v_grid[6]:=p_retry_grid[6];
  a:=v_grid[4]; b:=v_grid[5]; c:=v_grid[6]; charm_rerolled:=true;
 END IF;
 IF a=b AND b=c THEN
  v_match:='triple'; v_base:=CASE a WHEN 'moon' THEN 100 WHEN 'feather' THEN 150 WHEN 'orb' THEN 300 WHEN 'relic' THEN 500 WHEN 'crystal' THEN 750 WHEN 'seal' THEN 1000 END;
  v_reward:=CASE WHEN a='seal' THEN 2 ELSE 1 END;
 ELSIF a=b OR b=c OR a=c THEN v_match:='pair'; v_base:=25;
 ELSE v_match:='none'; v_base:=0;
 END IF;
 -- Combos are consecutive scored spins, not time-based. No rush; no loss of points.
 v_streak:=CASE WHEN v_base>0 THEN LEAST(p.combo_streak+1,1000000) ELSE 0 END;
 v_multiplier:=GREATEST(1,LEAST(3,v_streak)); v_points:=v_base*v_multiplier;
 bank:=p.spin_balance-1;
 v_reward:=LEAST(v_reward,24-bank); bank:=bank+v_reward;
 INSERT INTO fortune_spins(round_id,turn,request_id,grid,points,match,base_points,combo_streak,combo_multiplier,spin_reward,charm_used,charm_rerolled)
 VALUES(r.id,r.turns+1,p_request,v_grid,v_points,v_match,v_base,v_streak,v_multiplier,v_reward,charm_used,charm_rerolled)
 RETURNING * INTO s;
 UPDATE fortune_rounds SET turns=turns+1,rules_version=3,score=score+v_points,
 completed_at=CASE WHEN turns+1=10+bonus_turns THEN clock_timestamp() ELSE NULL END WHERE id=r.id;
 IF v_match='triple' THEN INSERT INTO fortune_artifacts(player_id,symbol) VALUES(p_player,a) ON CONFLICT DO NOTHING; END IF;
 -- The ledger gives every achievement one opportunity to credit +2 spins, up to 24.
 FOREACH ach IN ARRAY fortune_achievements_v3(p_player) LOOP
  IF NOT EXISTS(SELECT 1 FROM fortune_achievement_grants WHERE player_id=p_player AND achievement_id=ach) THEN
   n:=LEAST(2,24-bank);
   INSERT INTO fortune_achievement_grants(player_id,achievement_id,granted_spins) VALUES(p_player,ach,n) ON CONFLICT DO NOTHING;
   IF FOUND THEN bank:=bank+n; ach_reward:=ach_reward+n; new_ach:=array_append(new_ach,ach); END IF;
  END IF;
 END LOOP;
 anchor:=CASE WHEN bank>=12 THEN NULL ELSE COALESCE(p.spin_refill_anchor,clock_timestamp()) END;
 UPDATE fortune_players SET spin_balance=bank,spin_refill_anchor=anchor,combo_streak=v_streak,lucky_charm=false,next_spin_at=NULL WHERE id=p_player;
 UPDATE fortune_spins SET achievement_reward=ach_reward,unlocked_achievements=new_ach WHERE id=s.id RETURNING * INTO s;
 RETURN s;
END $$;

-- Clearly free, no banking integration. The refill is available only when empty,
-- at most once per 24 hours; a player may always wait for normal refills instead.
CREATE OR REPLACE FUNCTION fortune_claim_free_refill(p_player uuid)
RETURNS fortune_players LANGUAGE plpgsql AS $$
DECLARE p fortune_players; t timestamptz:=clock_timestamp();
BEGIN
 p:=fortune_refresh_bank(p_player);
 IF p.spin_balance<>0 THEN RAISE EXCEPTION 'Free refill is only available when empty'; END IF;
 IF p.free_refill_claimed_at IS NOT NULL AND p.free_refill_claimed_at+interval '24 hours'>t THEN RAISE EXCEPTION 'Free refill already claimed'; END IF;
 UPDATE fortune_players SET spin_balance=12,spin_refill_anchor=NULL,free_refill_claimed_at=t WHERE id=p_player RETURNING * INTO p;
 RETURN p;
END $$;

-- Points are virtual and earned totals never change. Purchases spend a separate wallet,
-- never cash or the lifetime-point leaderboard. Explicit, fixed-price, idempotent requests.
CREATE OR REPLACE FUNCTION fortune_purchase_v3(p_player uuid,p_request uuid,p_item text)
RETURNS fortune_players LANGUAGE plpgsql AS $$
DECLARE p fortune_players; purchase fortune_bank_purchases; total bigint; cost integer;
BEGIN
 p:=fortune_refresh_bank(p_player);
 SELECT * INTO purchase FROM fortune_bank_purchases WHERE player_id=p_player AND request_id=p_request;
 IF FOUND THEN
  IF purchase.item<>p_item THEN RAISE EXCEPTION 'Purchase request already used'; END IF;
  RETURN p;
 END IF;
 IF p_item='spins' THEN cost:=100;
  IF p.spin_balance>21 THEN RAISE EXCEPTION 'Not enough space in spin bank'; END IF;
 ELSIF p_item='luckyCharm' THEN cost:=150;
  IF p.lucky_charm THEN RAISE EXCEPTION 'Lucky Charm already active'; END IF;
 ELSE RAISE EXCEPTION 'Unknown shop item';
 END IF;
 SELECT COALESCE(SUM(score),0) INTO total FROM fortune_rounds WHERE player_id=p_player;
 IF total-p.spent_points<cost THEN RAISE EXCEPTION 'Not enough festival points'; END IF;
 INSERT INTO fortune_bank_purchases(player_id,request_id,item,cost) VALUES(p_player,p_request,p_item,cost);
 IF p_item='spins' THEN
  UPDATE fortune_players SET spent_points=spent_points+cost,spin_balance=spin_balance+3,
   spin_refill_anchor=CASE WHEN spin_balance+3>=12 THEN NULL ELSE spin_refill_anchor END WHERE id=p_player RETURNING * INTO p;
 ELSE
  UPDATE fortune_players SET spent_points=spent_points+cost,lucky_charm=true WHERE id=p_player RETURNING * INTO p;
 END IF;
 RETURN p;
END $$;

-- Preserve guest progress on account creation/merge. Existing accounts keep their own
-- spin bank (do not stack unlimited fresh-guest balances) and the later free-refill date.
-- Spent points move with scores. Unlock and purchase records are retained/transferred.
CREATE OR REPLACE FUNCTION fortune_claim(p_subject text,p_hash text,p_name text)
RETURNS fortune_players LANGUAGE plpgsql AS $$
DECLARE target fortune_players; guest fortune_players;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(p_subject,0));
 SELECT * INTO target FROM fortune_players WHERE auth_subject=p_subject FOR UPDATE;
 IF p_hash IS NOT NULL THEN
  SELECT * INTO guest FROM fortune_players WHERE guest_hash=p_hash AND guest_expires>now() AND auth_subject IS NULL FOR UPDATE;
 END IF;
 IF target.id IS NULL AND guest.id IS NOT NULL THEN
  UPDATE fortune_players SET auth_subject=p_subject,guest_hash=NULL,guest_expires=NULL,name=p_name WHERE id=guest.id RETURNING * INTO target;
 ELSIF target.id IS NULL THEN
  INSERT INTO fortune_players(auth_subject,name) VALUES(p_subject,p_name) RETURNING * INTO target;
 ELSIF guest.id IS NOT NULL THEN
  IF EXISTS(SELECT 1 FROM fortune_rounds WHERE player_id=target.id AND completed_at IS NULL) THEN
   UPDATE fortune_rounds SET completed_at=now() WHERE player_id=guest.id AND completed_at IS NULL;
  END IF;
  UPDATE fortune_rounds SET player_id=target.id WHERE player_id=guest.id;
  INSERT INTO fortune_artifacts(player_id,symbol,first_discovered_at) SELECT target.id,symbol,first_discovered_at FROM fortune_artifacts WHERE player_id=guest.id ON CONFLICT DO NOTHING;
  INSERT INTO fortune_room_members(room_id,player_id) SELECT room_id,target.id FROM fortune_room_members WHERE player_id=guest.id ON CONFLICT DO NOTHING;
  UPDATE fortune_rooms SET host_id=target.id WHERE host_id=guest.id;
  INSERT INTO fortune_achievement_grants(player_id,achievement_id,granted_spins,unlocked_at)
   SELECT target.id,achievement_id,granted_spins,unlocked_at FROM fortune_achievement_grants WHERE player_id=guest.id ON CONFLICT DO NOTHING;
  INSERT INTO fortune_bank_purchases(player_id,request_id,item,cost,created_at)
   SELECT target.id,request_id,item,cost,created_at FROM fortune_bank_purchases WHERE player_id=guest.id ON CONFLICT DO NOTHING;
  UPDATE fortune_players SET room_id=COALESCE(room_id,guest.room_id),
   spent_points=spent_points+guest.spent_points,
   free_refill_claimed_at=GREATEST(free_refill_claimed_at,guest.free_refill_claimed_at),
   lucky_charm=lucky_charm OR guest.lucky_charm WHERE id=target.id RETURNING * INTO target;
  UPDATE fortune_players SET guest_expires=now() WHERE id=guest.id;
 END IF;
 RETURN target;
END $$;
