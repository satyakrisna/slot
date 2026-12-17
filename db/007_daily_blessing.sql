-- A single daily blessing, shared by both reward choices and legacy clients.
-- Existing claim timestamps remain authoritative, including after account merges.
CREATE OR REPLACE FUNCTION fortune_claim_blessing(p_player uuid,p_reward text)
RETURNS fortune_players LANGUAGE plpgsql AS $$
DECLARE p fortune_players; t timestamptz;
BEGIN
 IF p_reward IS NULL OR p_reward NOT IN ('spins','points') THEN RAISE EXCEPTION 'Invalid blessing'; END IF;
 p:=fortune_refresh_bank(p_player); -- locks the player row until transaction ends
 t:=clock_timestamp();
 IF GREATEST(p.free_refill_claimed_at,p.daily_points_claimed_at)+interval '24 hours'>t THEN
  RAISE EXCEPTION 'Daily blessing already claimed';
 END IF;
 IF p_reward='spins' THEN
  IF p.spin_balance>12 THEN RAISE EXCEPTION 'Not enough space for 12 spins'; END IF;
  UPDATE fortune_players SET spin_balance=spin_balance+12,spin_refill_anchor=NULL,free_refill_claimed_at=t
  WHERE id=p_player RETURNING * INTO p;
 ELSE
  UPDATE fortune_players SET daily_points_granted=daily_points_granted+1000,daily_points_claimed_at=t
  WHERE id=p_player RETURNING * INTO p;
 END IF;
 RETURN p;
END $$;

-- Preserve previous endpoints during rollout, enforcing the same shared limit.
CREATE OR REPLACE FUNCTION fortune_claim_free_refill(p_player uuid)
RETURNS fortune_players LANGUAGE plpgsql AS $$
BEGIN
 RETURN fortune_claim_blessing(p_player,'spins');
EXCEPTION WHEN raise_exception THEN
 IF SQLERRM='Daily blessing already claimed' THEN RAISE EXCEPTION 'Free refill already claimed'; END IF;
 IF SQLERRM='Not enough space for 12 spins' THEN RAISE EXCEPTION 'Free refill is only available when empty'; END IF;
 RAISE;
END $$;

CREATE OR REPLACE FUNCTION fortune_claim_daily_points(p_player uuid)
RETURNS fortune_players LANGUAGE plpgsql AS $$
BEGIN
 RETURN fortune_claim_blessing(p_player,'points');
EXCEPTION WHEN raise_exception THEN
 IF SQLERRM='Daily blessing already claimed' THEN RAISE EXCEPTION 'Daily points already claimed'; END IF;
 RAISE;
END $$;
