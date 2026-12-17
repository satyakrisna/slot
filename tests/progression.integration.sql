-- Synthetic isolated branch test only. No production execution.
DO $$
DECLARE p fortune_players; guest fortune_players; target fortune_players; s fortune_spins; again fortune_spins; req uuid; n integer; points bigint; rscore bigint; prof jsonb;
 miss text[]:=ARRAY['moon','orb','seal','moon','orb','seal','moon','orb','seal'];
 pair text[]:=ARRAY['moon','orb','seal','moon','moon','seal','moon','orb','seal'];
 moon text[]:=ARRAY['moon','orb','seal','moon','moon','moon','moon','orb','seal'];
 jackpot text[]:=ARRAY['moon','orb','seal','seal','seal','seal','moon','orb','seal'];
 subject text:='progress-test-'||gen_random_uuid();
 merge_subject text:='progress-merge-test-'||gen_random_uuid(); merge_time timestamptz; historic_time timestamptz:=now()-interval '4 days';
BEGIN
 INSERT INTO fortune_players(guest_hash,guest_expires) VALUES('progress-test-'||gen_random_uuid(),now()+interval '1 day') RETURNING * INTO p;
 p:=fortune_claim_daily_points(p.id);
 IF p.daily_points_granted<>1000 OR p.spent_points<>0 OR (fortune_profile_snapshot(p.id,true)->>'points')::bigint<>0 THEN RAISE EXCEPTION 'Daily gift entered rank or wrong amount'; END IF;
 req:=gen_random_uuid();
 s:=fortune_spin_v4(p.id,req,miss,miss,100);
 IF s.points<>0 OR s.wager<>100 OR s.wager_payout<>0 OR s.wager_lost<>100 OR s.wager_profit<>0 THEN RAISE EXCEPTION 'Incorrect miss settlement'; END IF;
 again:=fortune_spin_v4(p.id,req,jackpot,jackpot,100);
 IF again.id<>s.id OR (SELECT spent_points FROM fortune_players WHERE id=p.id)<>100 THEN RAISE EXCEPTION 'Duplicate wager debited twice'; END IF;
 BEGIN
  PERFORM fortune_spin_v4(p.id,req,miss,miss,1000);RAISE EXCEPTION 'Modified duplicate stake accepted';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'Spin request already used' THEN RAISE; END IF; END;
 BEGIN
  PERFORM fortune_spin_v4(p.id,gen_random_uuid(),miss,miss,10000000);RAISE EXCEPTION 'Over-budget wager accepted';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'Not enough festival points' THEN RAISE; END IF; END;
 BEGIN
  PERFORM fortune_spin_v4(p.id,gen_random_uuid(),miss,miss,-100);RAISE EXCEPTION 'Negative wager accepted';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'Invalid wager' THEN RAISE; END IF; END;
 s:=fortune_spin_v4(p.id,gen_random_uuid(),pair,miss,100);
 IF s.points<>25 OR s.wager_payout<>100 OR s.wager_profit<>0 OR s.wager_lost<>0 OR s.free_points<>25 THEN RAISE EXCEPTION 'Pair principal counted as rank'; END IF;
 s:=fortune_spin_v4(p.id,gen_random_uuid(),moon,miss,100);
 IF s.points<>500 OR s.wager_payout<>400 OR s.wager_profit<>300 OR s.wager_lost<>0 OR s.free_points<>200 OR s.combo_multiplier<>2 THEN RAISE EXCEPTION 'Triple settlement wrong'; END IF;
 s:=fortune_spin_v4(p.id,gen_random_uuid(),jackpot,miss,1000);
 IF s.points<>42000 OR s.wager_payout<>40000 OR s.wager_profit<>39000 OR s.free_points<>3000 OR s.combo_multiplier<>3 THEN RAISE EXCEPTION 'Jackpot settlement wrong'; END IF;
 SELECT SUM(score) INTO points FROM fortune_rounds WHERE player_id=p.id;
 IF points<>42525 OR NOT EXISTS(SELECT 1 FROM fortune_achievement_grants WHERE player_id=p.id AND achievement_id='streak-3') THEN RAISE EXCEPTION 'Lifetime score or milestone wrong'; END IF;
 p:=fortune_purchase_v3(p.id,gen_random_uuid(),'luckyCharm');
 s:=fortune_spin_v4(p.id,gen_random_uuid(),miss,jackpot,100);
 IF s.match<>'none' OR s.charm_used OR s.charm_rerolled OR NOT (SELECT lucky_charm FROM fortune_players WHERE id=p.id) THEN RAISE EXCEPTION 'Charm applied to wagered spin'; END IF;
 s:=fortune_spin_v4(p.id,gen_random_uuid(),miss,jackpot,0);
 IF s.match<>'triple' OR NOT s.charm_used OR NOT s.charm_rerolled OR (SELECT lucky_charm FROM fortune_players WHERE id=p.id) THEN RAISE EXCEPTION 'Charm not used on free spin'; END IF;
 -- Bigint regression: a synthetic earned bankroll followed by real V4 settlement.
 UPDATE fortune_players SET spin_balance=24 WHERE id=p.id;
 FOR n IN 1..4 LOOP s:=fortune_spin_v4(p.id,gen_random_uuid(),miss,miss,0); END LOOP;
 INSERT INTO fortune_rounds(player_id,score,turns,completed_at,rules_version) VALUES(p.id,999999000,10,now(),4);
 FOR n IN 1..10 LOOP
  s:=fortune_spin_v4(p.id,gen_random_uuid(),jackpot,miss,10000000);
  IF s.wager_payout<>400000000 OR s.wager_profit<>390000000 THEN RAISE EXCEPTION 'High stake settlement wrong'; END IF;
 END LOOP;
 SELECT SUM(score),MAX(score) INTO points,rscore FROM fortune_rounds WHERE player_id=p.id;
 prof:=fortune_profile_snapshot(p.id,true);
 IF points<=2147483647 OR rscore<=2147483647 OR (prof->>'points')::bigint<>points OR (prof->>'best')::bigint<>rscore THEN RAISE EXCEPTION 'Bigint score truncated or best lost % % %',points,rscore,prof->>'best'; END IF;
 IF NOT EXISTS(SELECT 1 FROM fortune_achievement_grants WHERE player_id=p.id AND achievement_id='billion') THEN RAISE EXCEPTION 'Billion milestone not earned'; END IF;
 p:=fortune_save_profile(p.id,'Synthetic Billion',false,'billionaire',NULL,false,'billionaire','billionaire',ARRAY['billion']);
 IF p.profile_avatar<>'billionaire' THEN RAISE EXCEPTION 'Milestone cosmetic not available'; END IF;
 -- Independent low-wallet gift cooldown and purchases can use gift funds.
 INSERT INTO fortune_players(guest_hash,guest_expires) VALUES('progress-test-'||gen_random_uuid(),now()+interval '1 day') RETURNING * INTO guest;
 guest:=fortune_claim_daily_points(guest.id);
 s:=fortune_spin_v4(guest.id,gen_random_uuid(),miss,miss,1000);
 BEGIN
  PERFORM fortune_claim_daily_points(guest.id);RAISE EXCEPTION 'Duplicate daily gift accepted';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'Daily points already claimed' THEN RAISE; END IF; END;
 UPDATE fortune_players SET daily_points_claimed_at=now()-interval '25 hours' WHERE id=guest.id;
 guest:=fortune_claim_daily_points(guest.id);
 guest:=fortune_purchase_v3(guest.id,gen_random_uuid(),'spins');
 IF guest.daily_points_granted<>2000 OR guest.spent_points<>1100 OR (fortune_profile_snapshot(guest.id,true)->>'points')::bigint<>0 THEN RAISE EXCEPTION 'Gift funds purchase accounting failed'; END IF;
 BEGIN
  PERFORM fortune_save_profile(guest.id,'Synthetic',false,'sultan',NULL,false,'classic','festival','{}');RAISE EXCEPTION 'Locked avatar accepted';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'Cosmetic not unlocked' THEN RAISE; END IF; END;
 target:=fortune_claim(subject,NULL,'Existing');
 target:=fortune_claim(subject,guest.guest_hash,'Existing');
 IF target.daily_points_granted<>0 OR target.spent_points<>0 OR target.daily_points_claimed_at IS NULL THEN RAISE EXCEPTION 'Unused daily gift transferred or daily cooldown lost'; END IF;
 -- The target and guest individually have old milestones, but together reach 1B.
 -- Only the new billion milestone pays two spins; no historic grant may repeat.
 target:=fortune_claim(merge_subject,NULL,'Existing milestone account');
 INSERT INTO fortune_rounds(player_id,score,turns,completed_at,rules_version) VALUES(target.id,600000000,10,now(),4);
 INSERT INTO fortune_achievement_grants(player_id,achievement_id,granted_spins,unlocked_at)
 SELECT target.id,achievement_id,0,historic_time FROM unnest(fortune_achievements_v3(target.id)) achievement_id;
 UPDATE fortune_players SET spin_balance=10 WHERE id=target.id;
 INSERT INTO fortune_players(guest_hash,guest_expires) VALUES('progress-merge-test-'||gen_random_uuid(),now()+interval '1 day') RETURNING * INTO guest;
 INSERT INTO fortune_rounds(player_id,score,turns,completed_at,rules_version) VALUES(guest.id,600000000,10,now(),4);
 INSERT INTO fortune_achievement_grants(player_id,achievement_id,granted_spins,unlocked_at)
 SELECT guest.id,achievement_id,0,historic_time FROM unnest(fortune_achievements_v3(guest.id)) achievement_id;
 merge_time:=clock_timestamp();
 target:=fortune_claim(merge_subject,guest.guest_hash,'Existing milestone account');
 IF target.spin_balance<>12 OR NOT EXISTS(SELECT 1 FROM fortune_achievement_grants WHERE player_id=target.id AND achievement_id='billion' AND unlocked_at>=merge_time AND granted_spins=2) THEN RAISE EXCEPTION 'Merge milestone not granted immediately'; END IF;
 IF EXISTS(SELECT 1 FROM fortune_achievement_grants WHERE player_id=target.id AND achievement_id<>'billion' AND (granted_spins<>0 OR unlocked_at<>historic_time)) THEN RAISE EXCEPTION 'Historic grant rewarded again or timestamp changed'; END IF;
 target:=fortune_claim(merge_subject,guest.guest_hash,'Existing milestone account');
 IF target.spin_balance<>12 OR (fortune_profile_snapshot(target.id,true)->>'points')::bigint<>1200000000 THEN RAISE EXCEPTION 'Repeat guest merge changed balance or rank'; END IF;
 RAISE NOTICE 'Progression integration assertions passed';
END $$;
