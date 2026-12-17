-- Run only against an isolated test branch, after 001..004. Creates synthetic players.
-- Assertions use explicit exceptions, and every earlier statement rolls back on failure.
DO $$
DECLARE
 u uuid; guest uuid; legacy_subject text:='v3-test-'||gen_random_uuid();
 req uuid:=gen_random_uuid(); purchase_req uuid:=gen_random_uuid();
 s fortune_spins; prior fortune_spins; p fortune_players; z bigint; i integer;
 miss text[]:=ARRAY['moon','orb','feather','moon','orb','seal','orb','moon','feather'];
 pair_grid text[]:=ARRAY['moon','orb','feather','moon','moon','seal','orb','moon','feather'];
 triple_grid text[]:=ARRAY['moon','orb','feather','moon','moon','moon','orb','moon','feather'];
 jackpot_grid text[]:=ARRAY['moon','orb','feather','seal','seal','seal','orb','moon','feather'];
 caught boolean;
BEGIN
 INSERT INTO fortune_players(guest_hash,guest_expires) VALUES('bank-test-'||gen_random_uuid(),now()+interval '1 day') RETURNING id INTO u;
 p:=fortune_refresh_bank(u); IF p.spin_balance<>12 OR p.spin_refill_anchor IS NOT NULL THEN RAISE EXCEPTION 'Initial bank failed'; END IF;
 s:=fortune_spin_v3(u,req,miss,miss); p:=fortune_refresh_bank(u);
 IF s.points<>0 OR s.combo_streak<>0 OR p.spin_balance<>11 OR p.spin_refill_anchor IS NULL THEN RAISE EXCEPTION 'Debit or timer failed'; END IF;
 prior:=fortune_spin_v3(u,req,jackpot_grid,jackpot_grid); p:=fortune_refresh_bank(u);
 IF prior.id<>s.id OR prior.points<>0 OR p.spin_balance<>11 THEN RAISE EXCEPTION 'Idempotency failed'; END IF;
 s:=fortune_spin_v3(u,gen_random_uuid(),pair_grid,miss); p:=fortune_refresh_bank(u);
 IF s.points<>25 OR s.base_points<>25 OR s.combo_streak<>1 OR s.combo_multiplier<>1 OR s.achievement_reward<>2 OR NOT('first-match'=ANY(s.unlocked_achievements)) OR p.spin_balance<>12 THEN RAISE EXCEPTION 'First achievement or combo failed: %,%,%',s.achievement_reward,s.unlocked_achievements,p.spin_balance; END IF;
 s:=fortune_spin_v3(u,gen_random_uuid(),pair_grid,miss); IF s.points<>50 OR s.combo_multiplier<>2 THEN RAISE EXCEPTION 'Second combo failed'; END IF;
 s:=fortune_spin_v3(u,gen_random_uuid(),pair_grid,miss); IF s.points<>75 OR s.combo_multiplier<>3 THEN RAISE EXCEPTION 'Third combo failed'; END IF;
 s:=fortune_spin_v3(u,gen_random_uuid(),miss,miss); IF s.points<>0 OR s.combo_streak<>0 OR s.combo_multiplier<>1 THEN RAISE EXCEPTION 'Miss/reset failed'; END IF;
 s:=fortune_spin_v3(u,gen_random_uuid(),triple_grid,miss);
 IF s.points<>100 OR s.spin_reward<>1 OR s.achievement_reward<>4 OR NOT('triple'=ANY(s.unlocked_achievements)) OR NOT('bonus'=ANY(s.unlocked_achievements)) THEN RAISE EXCEPTION 'Triple reward or achievement failed: %,%,%',s.points,s.spin_reward,s.achievement_reward; END IF;
 p:=fortune_refresh_bank(u); i:=p.spin_balance;
 p:=fortune_purchase_v3(u,purchase_req,'spins'); IF p.spin_balance<>i+3 OR p.spent_points<>100 THEN RAISE EXCEPTION 'Spin purchase failed'; END IF;
 p:=fortune_purchase_v3(u,purchase_req,'spins'); IF p.spin_balance<>i+3 OR p.spent_points<>100 THEN RAISE EXCEPTION 'Purchase replay failed'; END IF;
 p:=fortune_purchase_v3(u,gen_random_uuid(),'luckyCharm'); IF NOT p.lucky_charm OR p.spent_points<>250 THEN RAISE EXCEPTION 'Charm purchase failed'; END IF;
 caught:=false; BEGIN PERFORM fortune_purchase_v3(u,gen_random_uuid(),'spins'); EXCEPTION WHEN others THEN IF SQLERRM='Not enough festival points' THEN caught:=true; ELSE RAISE; END IF; END;
 IF NOT caught THEN RAISE EXCEPTION 'Insufficient wallet did not reject'; END IF;
 s:=fortune_spin_v3(u,gen_random_uuid(),miss,pair_grid); p:=fortune_refresh_bank(u);
 IF NOT s.charm_used OR NOT s.charm_rerolled OR p.lucky_charm OR s.points<>50 OR s.base_points<>25 OR s.grid[4]<>'moon' OR s.grid[5]<>'moon' THEN RAISE EXCEPTION 'Charm reroll/combo failed'; END IF;
 s:=fortune_spin_v3(u,gen_random_uuid(),jackpot_grid,miss); p:=fortune_refresh_bank(u);
 IF s.points<>3000 OR s.base_points<>1000 OR s.spin_reward<>2 OR s.combo_multiplier<>3 OR s.achievement_reward<>4 OR NOT('rampage'=ANY(s.unlocked_achievements)) OR NOT('thousand'=ANY(s.unlocked_achievements)) THEN RAISE EXCEPTION 'Jackpot reward failed: %,%,%,%',s.points,s.base_points,s.spin_reward,s.achievement_reward; END IF;
 SELECT SUM(score) INTO z FROM fortune_rounds WHERE player_id=u;
 IF z<>3300 OR p.spent_points<>250 THEN RAISE EXCEPTION 'Lifetime and wallet totals not independent: % %',z,p.spent_points; END IF;
 p:=fortune_purchase_v3(u,gen_random_uuid(),'luckyCharm');
 s:=fortune_spin_v3(u,gen_random_uuid(),pair_grid,jackpot_grid);
 IF NOT s.charm_used OR s.charm_rerolled OR s.points<>75 THEN RAISE EXCEPTION 'Charm must not reroll an initial win'; END IF;
 s:=fortune_spin_v3(u,gen_random_uuid(),pair_grid,miss);
 IF s.turn<>10 OR NOT('round'=ANY(s.unlocked_achievements)) THEN RAISE EXCEPTION 'Round finalization or reward failed: % %',s.turn,s.unlocked_achievements; END IF;
 prior:=s; s:=fortune_spin_v3(u,gen_random_uuid(),pair_grid,miss);
 IF s.turn<>1 OR s.round_id=prior.round_id OR s.combo_multiplier<>3 THEN RAISE EXCEPTION 'Automatic rollover and combo continuity failed'; END IF;
 UPDATE fortune_players SET spin_balance=24,spin_refill_anchor=NULL WHERE id=u;
 s:=fortune_spin_v3(u,gen_random_uuid(),jackpot_grid,miss); p:=fortune_refresh_bank(u);
 IF p.spin_balance<>24 OR s.spin_reward<>1 THEN RAISE EXCEPTION 'Reward bank cap failed'; END IF;
 caught:=false; BEGIN PERFORM fortune_purchase_v3(u,gen_random_uuid(),'spins'); EXCEPTION WHEN others THEN IF SQLERRM='Not enough space in spin bank' THEN caught:=true; ELSE RAISE; END IF; END;
 IF NOT caught THEN RAISE EXCEPTION 'Purchase bank cap failed'; END IF;
 UPDATE fortune_players SET spin_balance=8,spin_refill_anchor=clock_timestamp()-interval '7 minutes' WHERE id=u;
 p:=fortune_refresh_bank(u);
 IF p.spin_balance<>10 OR p.spin_refill_anchor IS NULL THEN RAISE EXCEPTION 'Three-minute interval refill failed %',p.spin_balance; END IF;
 UPDATE fortune_players SET spin_balance=10,spin_refill_anchor=clock_timestamp()-interval '2 hours' WHERE id=u;
 p:=fortune_refresh_bank(u);
 IF p.spin_balance<>12 OR p.spin_refill_anchor IS NOT NULL THEN RAISE EXCEPTION 'Regular refill cap failed'; END IF;
 UPDATE fortune_players SET spin_balance=0,spin_refill_anchor=clock_timestamp(),free_refill_claimed_at=NULL WHERE id=u;
 caught:=false; BEGIN PERFORM fortune_spin_v3(u,gen_random_uuid(),pair_grid,miss); EXCEPTION WHEN others THEN IF SQLERRM='No spins available' THEN caught:=true; ELSE RAISE; END IF; END;
 IF NOT caught THEN RAISE EXCEPTION 'Empty spin bank failed'; END IF;
 p:=fortune_claim_free_refill(u); IF p.spin_balance<>12 OR p.free_refill_claimed_at IS NULL THEN RAISE EXCEPTION 'Free refill failed'; END IF;
 UPDATE fortune_players SET spin_balance=0,spin_refill_anchor=clock_timestamp() WHERE id=u;
 caught:=false; BEGIN PERFORM fortune_claim_free_refill(u); EXCEPTION WHEN others THEN IF SQLERRM='Free refill already claimed' THEN caught:=true; ELSE RAISE; END IF; END;
 IF NOT caught THEN RAISE EXCEPTION 'Daily refill limit failed'; END IF;
 -- New account creation from guest retains the original ID/state.
 SELECT * INTO p FROM fortune_players WHERE id=u;
 p:=fortune_claim(legacy_subject,p.guest_hash,'Test Account');
 IF p.id<>u OR p.spent_points<>400 OR p.spin_balance<>0 THEN RAISE EXCEPTION 'Guest account linking lost wallet/balance'; END IF;
 -- Existing account merges earned points and spending but never stacks fresh banks.
 INSERT INTO fortune_players(guest_hash,guest_expires) VALUES('bank-merge-'||gen_random_uuid(),now()+interval '1 day') RETURNING id INTO guest;
 s:=fortune_spin_v3(guest,gen_random_uuid(),jackpot_grid,miss);
 p:=fortune_purchase_v3(guest,gen_random_uuid(),'luckyCharm');
 p:=fortune_claim(legacy_subject,p.guest_hash,'Test Account');
 IF p.id<>u OR p.spent_points<>550 OR p.spin_balance<>0 OR NOT p.lucky_charm THEN RAISE EXCEPTION 'Existing account merge altered bank or wallet: % %',p.spin_balance,p.spent_points; END IF;
 SELECT COUNT(*) INTO z FROM fortune_achievement_grants WHERE player_id=u AND achievement_id='rampage';
 IF z<>1 THEN RAISE EXCEPTION 'Merge duplicated an achievement'; END IF;
END $$;
