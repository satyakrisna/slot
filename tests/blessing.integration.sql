-- Run on an isolated branch after migration 007. Roll back test fixtures internally.
DO $$
DECLARE a fortune_players; b fortune_players; c fortune_players; d fortune_players; existing fortune_players;
BEGIN
 BEGIN
  INSERT INTO fortune_players(guest_hash,guest_expires) VALUES('blessing-'||gen_random_uuid(),now()+interval '1 day') RETURNING * INTO a;
  a:=fortune_claim_blessing(a.id,'points');
  IF a.daily_points_granted<>1000 OR a.spin_balance<>12 THEN RAISE EXCEPTION 'wrong point gift'; END IF;
  BEGIN PERFORM fortune_claim_blessing(a.id,'spins'); RAISE EXCEPTION 'cross claim accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Daily blessing already claimed' THEN RAISE; END IF; END;
  BEGIN PERFORM fortune_claim_daily_points(a.id); RAISE EXCEPTION 'duplicate old endpoint accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Daily points already claimed' THEN RAISE; END IF; END;
  IF (fortune_profile_snapshot(a.id,true)->>'points')::bigint<>0 THEN RAISE EXCEPTION 'gift entered rank'; END IF;
  UPDATE fortune_players SET daily_points_claimed_at=clock_timestamp()-interval '25 hours' WHERE id=a.id;
  a:=fortune_claim_blessing(a.id,'spins');
  IF a.spin_balance<>24 OR a.daily_points_granted<>1000 THEN RAISE EXCEPTION 'wrong spin gift'; END IF;
  BEGIN PERFORM fortune_claim_blessing(a.id,'points'); RAISE EXCEPTION 'reverse cross claim accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Daily blessing already claimed' THEN RAISE; END IF; END;
  BEGIN PERFORM fortune_claim_free_refill(a.id); RAISE EXCEPTION 'legacy refill accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Free refill already claimed' THEN RAISE; END IF; END;
  INSERT INTO fortune_players(guest_hash,guest_expires,spin_balance) VALUES('blessing-'||gen_random_uuid(),now()+interval '1 day',23) RETURNING * INTO b;
  BEGIN PERFORM fortune_claim_blessing(b.id,'spins'); RAISE EXCEPTION 'bank overflow accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Not enough space for 12 spins' THEN RAISE; END IF; END;
  b:=fortune_claim_blessing(b.id,'points');
  IF b.daily_points_granted<>1000 OR b.spin_balance<>23 THEN RAISE EXCEPTION 'failed claim consumed blessing'; END IF;
  INSERT INTO fortune_players(guest_hash,guest_expires,free_refill_claimed_at) VALUES('blessing-'||gen_random_uuid(),now()+interval '1 day',clock_timestamp()) RETURNING * INTO c;
  BEGIN PERFORM fortune_claim_blessing(c.id,'points'); RAISE EXCEPTION 'legacy timestamp ignored'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Daily blessing already claimed' THEN RAISE; END IF; END;
  INSERT INTO fortune_players(guest_hash,guest_expires,spin_balance) VALUES('blessing-'||gen_random_uuid(),now()+interval '1 day',0) RETURNING * INTO d;
  d:=fortune_claim_blessing(d.id,'spins');
  IF d.spin_balance<>12 OR d.spin_refill_anchor IS NOT NULL THEN RAISE EXCEPTION 'empty bank refill failed'; END IF;
  existing:=fortune_claim('blessing-account-'||gen_random_uuid(),NULL,'Existing');
  existing:=fortune_claim(existing.auth_subject,d.guest_hash,'Existing');
  BEGIN PERFORM fortune_claim_blessing(existing.id,'points'); RAISE EXCEPTION 'merge bypassed cooldown'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Daily blessing already claimed' THEN RAISE; END IF; END;
  RAISE EXCEPTION USING ERRCODE='P9999', MESSAGE='rollback successful fixtures';
 EXCEPTION WHEN SQLSTATE 'P9999' THEN NULL;
 END;
END $$;
