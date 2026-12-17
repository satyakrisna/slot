-- Isolated fixtures. Successful assertions are rolled back.
DO $$
DECLARE p fortune_players; q fortune_players; s fortune_spins; pair text[]:=ARRAY['moon','moon','moon','moon','moon','orb','seal','seal','seal']; jackpot text[]:=ARRAY['moon','moon','moon','seal','seal','seal','moon','moon','moon']; score_before bigint;
BEGIN
 BEGIN
  INSERT INTO fortune_players(guest_hash,guest_expires) VALUES('realm-test-'||gen_random_uuid(),now()+interval '1 day') RETURNING * INTO p;
  INSERT INTO fortune_rounds(player_id,score,turns,completed_at,rules_version) VALUES(p.id,10000,10,now(),4);
  s:=fortune_spin_v5(p.id,gen_random_uuid(),pair,pair,1000);
  IF s.realm_multiplier<>20 OR s.points<>500 OR s.free_points<>500 OR s.wager_payout<>1000 OR s.wager_profit<>0 THEN RAISE EXCEPTION 'Realm score or wager settlement incorrect'; END IF;
  IF NOT('ten-thousand'=ANY(fortune_achievements_v3(p.id))) OR NOT('points-2500'=ANY(fortune_achievements_v3(p.id))) THEN RAISE EXCEPTION 'New point achievements missing'; END IF;
  p:=fortune_save_profile(p.id,'Realm test',true,'jade',NULL,false,'jade','jade',ARRAY['points-2500']);
  IF p.profile_avatar<>'jade' OR p.profile_frame<>'jade' OR p.profile_background<>'jade' THEN RAISE EXCEPTION 'Earned theme rejected'; END IF;
  BEGIN PERFORM fortune_save_profile(p.id,'Locked',true,'obsidian',NULL,false,'obsidian','obsidian','{}'); RAISE EXCEPTION 'Locked theme accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Cosmetic not unlocked' THEN RAISE; END IF; END;
  SELECT COALESCE(SUM(score),0) INTO score_before FROM fortune_rounds WHERE player_id=p.id;
  p:=fortune_claim_blessing_v2(p.id,'points');
  IF p.daily_points_granted<>20000 OR (fortune_profile_snapshot(p.id,true)->>'points')::bigint<>score_before THEN RAISE EXCEPTION 'Scaled blessing wrong'; END IF;
  BEGIN PERFORM fortune_claim_blessing_v2(p.id,'spins'); RAISE EXCEPTION 'Shared cooldown ignored'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Daily blessing already claimed' THEN RAISE; END IF; END;
  UPDATE fortune_players SET spin_balance=10 WHERE id=p.id;
  BEGIN PERFORM fortune_purchase_v4(p.id,gen_random_uuid(),'spins',300); RAISE EXCEPTION 'Stale price accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Shop price changed' THEN RAISE; END IF; END;
  p:=fortune_purchase_v4(p.id,gen_random_uuid(),'spins',6000);
  IF p.spin_balance<>13 OR p.spent_points<>6000 THEN RAISE EXCEPTION 'Scaled pack incorrect'; END IF;
  INSERT INTO fortune_players(guest_hash,guest_expires) VALUES('realm-test-'||gen_random_uuid(),now()+interval '1 day') RETURNING * INTO q;
  INSERT INTO fortune_rounds(player_id,score,turns,completed_at,rules_version) VALUES(q.id,500000000,10,now(),4);
  s:=fortune_spin_v5(q.id,gen_random_uuid(),jackpot,jackpot,10000000);
  IF s.realm_multiplier<>250000 OR s.free_points<>250000000 OR s.wager_profit<>390000000 OR s.points<>640000000 THEN RAISE EXCEPTION 'High realm overflow or wrong payout'; END IF;
  IF NOT('billion'=ANY(fortune_achievements_v3(q.id))) THEN RAISE EXCEPTION 'Billion gate not crossed'; END IF;
  q:=fortune_save_profile(q.id,'Endgame',true,'billionaire',NULL,false,'billionaire','billionaire',ARRAY['billion']);
  IF q.profile_frame<>'billionaire' THEN RAISE EXCEPTION 'Billion cosmetic rejected'; END IF;
  RAISE EXCEPTION USING ERRCODE='P9999',MESSAGE='rollback fixtures';
 EXCEPTION WHEN SQLSTATE 'P9999' THEN NULL;
 END;
END $$;
