-- Preserve the existing rounds and scores. Expand round capacity for two bonus turns.
ALTER TABLE fortune_rounds ADD COLUMN IF NOT EXISTS bonus_turns integer NOT NULL DEFAULT 0 CHECK (bonus_turns BETWEEN 0 AND 2);
ALTER TABLE fortune_spins ADD COLUMN IF NOT EXISTS bonus_awarded integer NOT NULL DEFAULT 0 CHECK (bonus_awarded BETWEEN 0 AND 1);
ALTER TABLE fortune_players ADD COLUMN IF NOT EXISTS next_spin_at timestamptz;
ALTER TABLE fortune_players ADD COLUMN IF NOT EXISTS public_name boolean NOT NULL DEFAULT false;
ALTER TABLE fortune_rounds DROP CONSTRAINT IF EXISTS fortune_rounds_turns_check, ADD CONSTRAINT fortune_rounds_turns_check CHECK (turns BETWEEN 0 AND 12 AND turns <= 10+bonus_turns);
ALTER TABLE fortune_spins DROP CONSTRAINT IF EXISTS fortune_spins_turn_check, ADD CONSTRAINT fortune_spins_turn_check CHECK (turn BETWEEN 1 AND 12);
ALTER TABLE fortune_rounds ALTER COLUMN rules_version SET DEFAULT 2;
CREATE OR REPLACE FUNCTION fortune_spin_v2(p_player uuid,p_round uuid,p_request uuid,p_grid text[])
RETURNS fortune_spins LANGUAGE plpgsql AS $$
DECLARE r fortune_rounds; s fortune_spins; a text; b text; c text; v_points integer; v_match text; v_bonus integer := 0; cooldown timestamptz;
BEGIN
 SELECT next_spin_at INTO cooldown FROM fortune_players WHERE id=p_player FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Player not found'; END IF;
 SELECT * INTO r FROM fortune_rounds WHERE id=p_round AND player_id=p_player FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Round not found'; END IF;
 SELECT * INTO s FROM fortune_spins WHERE round_id=p_round AND request_id=p_request;
 IF FOUND THEN RETURN s; END IF;
 IF cooldown > clock_timestamp() THEN RAISE EXCEPTION 'Spin cooldown'; END IF;
 IF r.completed_at IS NOT NULL OR r.turns>=10+r.bonus_turns THEN RAISE EXCEPTION 'Round complete'; END IF;
 IF cardinality(p_grid) IS DISTINCT FROM 9 OR NOT (p_grid <@ ARRAY['moon','feather','orb','relic','crystal','seal']) THEN RAISE EXCEPTION 'Invalid grid'; END IF;
 a:=p_grid[4]; b:=p_grid[5]; c:=p_grid[6];
 IF a=b AND b=c THEN
  v_match:='triple'; v_points:=CASE a WHEN 'moon' THEN 100 WHEN 'feather' THEN 150 WHEN 'orb' THEN 300 WHEN 'relic' THEN 500 WHEN 'crystal' THEN 750 WHEN 'seal' THEN 1000 END;
  IF r.bonus_turns<2 THEN v_bonus:=1; END IF;
 ELSIF a=b OR b=c OR a=c THEN v_match:='pair'; v_points:=25;
 ELSE v_match:='none'; v_points:=0; END IF;
 INSERT INTO fortune_spins(round_id,turn,request_id,grid,points,match,bonus_awarded) VALUES(p_round,r.turns+1,p_request,p_grid,v_points,v_match,v_bonus) RETURNING * INTO s;
 UPDATE fortune_rounds SET turns=turns+1,bonus_turns=bonus_turns+v_bonus,rules_version=2,score=score+v_points,completed_at=CASE WHEN turns+1=10+bonus_turns+v_bonus THEN clock_timestamp() ELSE NULL END WHERE id=p_round;
 UPDATE fortune_players SET next_spin_at=clock_timestamp()+interval '5 seconds' WHERE id=p_player;
 IF v_match='triple' THEN INSERT INTO fortune_artifacts(player_id,symbol) VALUES(p_player,a) ON CONFLICT DO NOTHING; END IF;
 RETURN s;
END $$;
