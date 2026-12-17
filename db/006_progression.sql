-- V4: optional virtual-point stakes, earned-point milestones, free daily points.
-- No real-world payment, redemption or stake on free spins. Use bigint accounting
-- because lifetime totals can exceed the 32-bit range.
ALTER TABLE fortune_rounds ALTER COLUMN score TYPE bigint;
ALTER TABLE fortune_spins ALTER COLUMN points TYPE bigint;
ALTER TABLE fortune_players ALTER COLUMN spent_points TYPE bigint;
ALTER TABLE fortune_players ADD COLUMN IF NOT EXISTS daily_points_granted bigint NOT NULL DEFAULT 0 CHECK(daily_points_granted>=0);
ALTER TABLE fortune_players ADD COLUMN IF NOT EXISTS daily_points_claimed_at timestamptz;
ALTER TABLE fortune_spins ADD COLUMN IF NOT EXISTS wager bigint NOT NULL DEFAULT 0 CHECK(wager IN (0,100,1000,10000,100000,1000000,10000000));
ALTER TABLE fortune_spins ADD COLUMN IF NOT EXISTS wager_payout bigint NOT NULL DEFAULT 0 CHECK(wager_payout>=0);
ALTER TABLE fortune_spins ADD COLUMN IF NOT EXISTS wager_profit bigint NOT NULL DEFAULT 0 CHECK(wager_profit>=0);
ALTER TABLE fortune_spins ADD COLUMN IF NOT EXISTS wager_lost bigint NOT NULL DEFAULT 0 CHECK(wager_lost>=0);
ALTER TABLE fortune_spins ADD COLUMN IF NOT EXISTS free_points bigint CHECK(free_points>=0);
ALTER TABLE fortune_rounds ALTER COLUMN rules_version SET DEFAULT 4;
ALTER TABLE fortune_players DROP CONSTRAINT IF EXISTS fortune_players_profile_avatar_check, ADD CONSTRAINT fortune_players_profile_avatar_check CHECK(profile_avatar IN ('nyros','god-sty','moon','feather','orb','relic','crystal','seal','photo','sultan','billionaire','lantern','storm'));
ALTER TABLE fortune_players DROP CONSTRAINT IF EXISTS fortune_players_profile_frame_check, ADD CONSTRAINT fortune_players_profile_frame_check CHECK(profile_frame IN ('classic','ember','gold','thunder','celestial','mythic','legend','billionaire'));
ALTER TABLE fortune_players DROP CONSTRAINT IF EXISTS fortune_players_profile_background_check, ADD CONSTRAINT fortune_players_profile_background_check CHECK(profile_background IN ('festival','twilight','royal','storm','celestial','mythic','legend','billionaire'));

CREATE OR REPLACE FUNCTION fortune_achievements_v3(p_player uuid)
RETURNS text[] LANGUAGE sql STABLE AS $$
 WITH rounds AS (
  SELECT COALESCE(SUM(score),0) points,COUNT(*) FILTER(WHERE completed_at IS NOT NULL AND turns=10+bonus_turns) completed
  FROM fortune_rounds WHERE player_id=p_player
 ), spins AS (
  SELECT COUNT(*) FILTER(WHERE s.match='triple') triples,
   COUNT(*) FILTER(WHERE s.match='triple' AND COALESCE(s.base_points,s.points) IN (500,750)) ultras,
   COUNT(*) FILTER(WHERE s.match='triple' AND COALESCE(s.base_points,s.points)=1000) jackpots,
   COALESCE(SUM(s.bonus_awarded+s.spin_reward),0) bonuses,COALESCE(MAX(s.combo_streak),0) max_streak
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
  CASE WHEN rounds.points>=1000 THEN 'thousand' END,
  CASE WHEN rounds.points>=10000 THEN 'ten-thousand' END,
  CASE WHEN rounds.points>=100000 THEN 'hundred-thousand' END,
  CASE WHEN rounds.points>=1000000 THEN 'million' END,
  CASE WHEN rounds.points>=10000000 THEN 'ten-million' END,
  CASE WHEN rounds.points>=100000000 THEN 'hundred-million' END,
  CASE WHEN rounds.points>=1000000000 THEN 'billion' END,
  CASE WHEN spins.max_streak>=3 THEN 'streak-3' END,
  CASE WHEN spins.max_streak>=5 THEN 'streak-5' END,
  CASE WHEN spins.max_streak>=10 THEN 'streak-10' END,
  CASE WHEN rounds.completed>=50 THEN 'rounds-50' END
 ],NULL::text) FROM rounds,spins,artifacts;
$$;

-- Preserve past progress and reconstruct event-based dates for newly introduced badges.
WITH earned_events AS (
 SELECT r.player_id,s.created_at,s.combo_streak,SUM(s.points) OVER(PARTITION BY r.player_id ORDER BY s.created_at,s.id ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) earned
 FROM fortune_spins s JOIN fortune_rounds r ON r.id=s.round_id
), completed_rounds AS (
 SELECT player_id,completed_at,ROW_NUMBER() OVER(PARTITION BY player_id ORDER BY completed_at,id) n FROM fortune_rounds WHERE completed_at IS NOT NULL AND turns=10+bonus_turns
), milestones AS (
 SELECT e.player_id,m.id,MIN(e.created_at) AS unlocked_at FROM earned_events e CROSS JOIN (VALUES ('ten-thousand',10000::bigint),('hundred-thousand',100000),('million',1000000),('ten-million',10000000),('hundred-million',100000000),('billion',1000000000)) m(id,threshold) WHERE e.earned>=m.threshold GROUP BY e.player_id,m.id
 UNION ALL SELECT e.player_id,m.id,MIN(e.created_at) FROM earned_events e CROSS JOIN (VALUES ('streak-3',3),('streak-5',5),('streak-10',10)) m(id,threshold) WHERE e.combo_streak>=m.threshold GROUP BY e.player_id,m.id
 UNION ALL SELECT player_id,'rounds-50',completed_at FROM completed_rounds WHERE n=50
)
INSERT INTO fortune_achievement_grants(player_id,achievement_id,granted_spins,unlocked_at)
SELECT player_id,id,0,unlocked_at FROM milestones ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION fortune_spin_v4(p_player uuid,p_request uuid,p_grid text[],p_retry_grid text[],p_wager bigint)
RETURNS fortune_spins LANGUAGE plpgsql AS $$
DECLARE
 p fortune_players; r fortune_rounds; s fortune_spins; a text; b text; c text; v_grid text[]:=p_grid;
 v_base integer; v_points bigint; v_free bigint; v_payout bigint:=0; v_profit bigint:=0; v_lost bigint:=0; total bigint; v_match text; v_reward integer:=0; v_streak integer; v_multiplier integer;
 bank integer; anchor timestamptz; ach_reward integer:=0; new_ach text[]:='{}'; ach text; n integer;
 charm_used boolean; charm_rerolled boolean:=false;
BEGIN
 p:=fortune_refresh_bank(p_player);
 SELECT fs.* INTO s FROM fortune_spins fs JOIN fortune_rounds fr ON fr.id=fs.round_id WHERE fr.player_id=p_player AND fs.request_id=p_request ORDER BY fs.created_at DESC LIMIT 1;
 IF FOUND THEN
  IF s.wager<>p_wager THEN RAISE EXCEPTION 'Spin request already used'; END IF;
  RETURN s;
 END IF;
 IF p_wager IS NULL OR p_wager NOT IN (0,100,1000,10000,100000,1000000,10000000) THEN RAISE EXCEPTION 'Invalid wager'; END IF;
 SELECT COALESCE(SUM(score),0)::bigint INTO total FROM fortune_rounds WHERE player_id=p_player;
 IF p_wager>GREATEST(0::bigint,total+p.daily_points_granted-p.spent_points) THEN RAISE EXCEPTION 'Not enough festival points'; END IF;
 IF p.spin_balance<1 THEN RAISE EXCEPTION 'No spins available'; END IF;
 IF cardinality(p_grid) IS DISTINCT FROM 9 OR NOT (p_grid <@ ARRAY['moon','feather','orb','relic','crystal','seal'])
   OR cardinality(p_retry_grid) IS DISTINCT FROM 9 OR NOT (p_retry_grid <@ ARRAY['moon','feather','orb','relic','crystal','seal']) THEN RAISE EXCEPTION 'Invalid grid'; END IF;
 SELECT * INTO r FROM fortune_rounds WHERE player_id=p_player AND completed_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN
  INSERT INTO fortune_rounds(player_id,room_id,rules_version) VALUES(p_player,p.room_id,4) RETURNING * INTO r;
 END IF;
 IF r.turns>=10+r.bonus_turns THEN RAISE EXCEPTION 'Round complete'; END IF;
 charm_used:=p.lucky_charm AND p_wager=0;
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
 -- Combos multiply only the free base score, never the optional stake payout.
 v_streak:=CASE WHEN v_base>0 THEN LEAST(p.combo_streak+1,1000000) ELSE 0 END;
 v_multiplier:=GREATEST(1,LEAST(3,v_streak)); v_free:=v_base*v_multiplier;
 v_payout:=p_wager*v_base/25;
 v_profit:=GREATEST(0,v_payout-p_wager);
 v_lost:=GREATEST(0,p_wager-v_payout);
 v_points:=v_free+v_profit;
 bank:=p.spin_balance-1;
 v_reward:=LEAST(v_reward,24-bank); bank:=bank+v_reward;
 INSERT INTO fortune_spins(round_id,turn,request_id,grid,points,match,base_points,combo_streak,combo_multiplier,spin_reward,charm_used,charm_rerolled,wager,wager_payout,wager_profit,wager_lost,free_points)
 VALUES(r.id,r.turns+1,p_request,v_grid,v_points,v_match,v_base,v_streak,v_multiplier,v_reward,charm_used,charm_rerolled,p_wager,v_payout,v_profit,v_lost,v_free)
 RETURNING * INTO s;
 UPDATE fortune_rounds SET turns=turns+1,rules_version=4,score=score+v_points,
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
 UPDATE fortune_players SET spin_balance=bank,spin_refill_anchor=anchor,combo_streak=v_streak,spent_points=spent_points+v_lost,lucky_charm=CASE WHEN charm_used THEN false ELSE lucky_charm END,next_spin_at=NULL WHERE id=p_player;
 UPDATE fortune_spins SET achievement_reward=ach_reward,unlocked_achievements=new_ach WHERE id=s.id RETURNING * INTO s;
 RETURN s;
END $$;

-- Daily virtual gift is spent from the wallet, never earned score or rank.
CREATE OR REPLACE FUNCTION fortune_claim_daily_points(p_player uuid)
RETURNS fortune_players LANGUAGE plpgsql AS $$
DECLARE p fortune_players; t timestamptz:=clock_timestamp(); earned bigint;
BEGIN
 p:=fortune_refresh_bank(p_player);
 SELECT COALESCE(SUM(score),0)::bigint INTO earned FROM fortune_rounds WHERE player_id=p_player;
 IF earned+p.daily_points_granted-p.spent_points>=1000 THEN RAISE EXCEPTION 'Daily points available when wallet below 1000'; END IF;
 IF p.daily_points_claimed_at IS NOT NULL AND p.daily_points_claimed_at+interval '24 hours'>t THEN RAISE EXCEPTION 'Daily points already claimed'; END IF;
 UPDATE fortune_players SET daily_points_granted=daily_points_granted+1000,daily_points_claimed_at=t WHERE id=p_player RETURNING * INTO p;
 RETURN p;
END $$;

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
 IF total+p.daily_points_granted-p.spent_points<cost THEN RAISE EXCEPTION 'Not enough festival points'; END IF;
 INSERT INTO fortune_bank_purchases(player_id,request_id,item,cost) VALUES(p_player,p_request,p_item,cost);
 IF p_item='spins' THEN
  UPDATE fortune_players SET spent_points=spent_points+cost,spin_balance=spin_balance+3,
   spin_refill_anchor=CASE WHEN spin_balance+3>=12 THEN NULL ELSE spin_refill_anchor END WHERE id=p_player RETURNING * INTO p;
 ELSE
  UPDATE fortune_players SET spent_points=spent_points+cost,lucky_charm=true WHERE id=p_player RETURNING * INTO p;
 END IF;
 RETURN p;
END $$;

CREATE OR REPLACE FUNCTION fortune_save_profile(p_player uuid,p_name text,p_public_name boolean,p_avatar text,p_photo text,p_public_photo boolean,p_frame text,p_background text,p_featured text[])
RETURNS fortune_players LANGUAGE plpgsql AS $$
DECLARE p fortune_players; unlocked text[]; n integer; nframe integer; nbackground integer;
BEGIN
 SELECT * INTO p FROM fortune_players WHERE id=p_player FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Player not found'; END IF;
 SELECT COALESCE(array_agg(achievement_id),'{}'::text[]) INTO unlocked FROM fortune_achievement_grants WHERE player_id=p_player;
 n:=cardinality(unlocked);
 nframe:=CASE p_frame WHEN 'classic' THEN 0 WHEN 'ember' THEN 2 WHEN 'gold' THEN 4 WHEN 'thunder' THEN 6 WHEN 'celestial' THEN 8 WHEN 'mythic' THEN 10 WHEN 'legend' THEN 14 WHEN 'billionaire' THEN 0 ELSE 999 END;
 nbackground:=CASE p_background WHEN 'festival' THEN 0 WHEN 'twilight' THEN 2 WHEN 'royal' THEN 4 WHEN 'storm' THEN 6 WHEN 'celestial' THEN 8 WHEN 'mythic' THEN 10 WHEN 'legend' THEN 14 WHEN 'billionaire' THEN 0 ELSE 999 END;
 IF n<nframe OR n<nbackground OR ((p_frame='billionaire' OR p_background='billionaire') AND NOT ('billion'=ANY(unlocked))) OR (p_avatar='sultan' AND NOT ('million'=ANY(unlocked))) OR (p_avatar='billionaire' AND NOT ('billion'=ANY(unlocked))) OR (p_avatar='lantern' AND NOT ('streak-3'=ANY(unlocked))) OR (p_avatar='storm' AND NOT ('ultra'=ANY(unlocked))) THEN RAISE EXCEPTION 'Cosmetic not unlocked'; END IF;
 IF p_featured IS NULL OR cardinality(p_featured)>3 OR NOT (p_featured <@ unlocked) OR cardinality(p_featured)<>(SELECT COUNT(DISTINCT x) FROM unnest(p_featured) x) THEN RAISE EXCEPTION 'Achievement not unlocked'; END IF;
 IF p_avatar IS NULL OR p_avatar NOT IN ('nyros','god-sty','moon','feather','orb','relic','crystal','seal','photo','sultan','billionaire','lantern','storm') THEN RAISE EXCEPTION 'Invalid avatar'; END IF;
 IF p_photo IS NULL AND (p_avatar='photo' OR p_public_photo) THEN RAISE EXCEPTION 'Photo required'; END IF;
 IF p_photo IS NOT NULL AND (length(p_photo)>109250 OR p_photo NOT SIMILAR TO 'data:image/(png|jpeg|webp);base64,%') THEN RAISE EXCEPTION 'Invalid photo'; END IF;
 UPDATE fortune_players SET name=p_name,public_name=p_public_name,profile_avatar=p_avatar,profile_photo=p_photo,public_photo=p_public_photo,profile_frame=p_frame,profile_background=p_background,profile_featured=p_featured WHERE id=p_player RETURNING * INTO p;
 RETURN p;
END $$;

CREATE OR REPLACE FUNCTION fortune_profile_snapshot(p_player uuid,p_private boolean)
RETURNS jsonb LANGUAGE sql STABLE AS $$
 SELECT jsonb_build_object(
  'id',p.id,'name',CASE WHEN p_private OR p.public_name THEN p.name ELSE 'Festival player '||upper(substr(p.id::text,1,6)) END,
  'publicName',p.public_name,'publicPhoto',p.public_photo,
  'avatar',CASE WHEN p.profile_avatar='photo' AND NOT (p_private OR p.public_photo) THEN 'nyros' ELSE p.profile_avatar END,
  'photo',CASE WHEN p_private OR (p.public_photo AND p.profile_avatar='photo') THEN p.profile_photo ELSE NULL END,
  'frame',p.profile_frame,'background',p.profile_background,'featured',p.profile_featured,
  'points',scores.points,'best',scores.best,'rounds',scores.rounds,
  'stats',jsonb_build_object('points',scores.points,'rounds',scores.rounds,'triples',spins.triples,'ultras',spins.ultras,'jackpots',spins.jackpots,'bonuses',spins.bonuses,'streak',spins.max_streak,'artifacts',artifacts.total),
  'achievementCount',grants.total,'unlocks',grants.entries
 )
 FROM fortune_players p
 CROSS JOIN LATERAL (SELECT COALESCE(SUM(score),0)::bigint points,COALESCE(MAX(score) FILTER(WHERE completed_at IS NOT NULL AND turns=10+bonus_turns),0)::bigint best,COUNT(*) FILTER(WHERE completed_at IS NOT NULL AND turns=10+bonus_turns)::integer rounds FROM fortune_rounds WHERE player_id=p.id) scores
 CROSS JOIN LATERAL (SELECT COUNT(*) FILTER(WHERE s.match='triple')::integer triples,COUNT(*) FILTER(WHERE s.match='triple' AND COALESCE(s.base_points,s.points) IN (500,750))::integer ultras,COUNT(*) FILTER(WHERE s.match='triple' AND COALESCE(s.base_points,s.points)=1000)::integer jackpots,COALESCE(SUM(s.bonus_awarded+s.spin_reward),0)::integer bonuses,COALESCE(MAX(s.combo_streak),0)::integer max_streak FROM fortune_spins s JOIN fortune_rounds r ON r.id=s.round_id WHERE r.player_id=p.id) spins
 CROSS JOIN LATERAL (SELECT COUNT(*)::integer total FROM fortune_artifacts WHERE player_id=p.id) artifacts
 CROSS JOIN LATERAL (SELECT COUNT(*)::integer total,COALESCE(jsonb_object_agg(achievement_id,unlocked_at),'{}'::jsonb) entries FROM fortune_achievement_grants WHERE player_id=p.id) grants
 WHERE p.id=p_player AND (p_private OR p.auth_subject IS NOT NULL OR p.guest_expires>now());
$$;

-- Existing-account merge transfers earned scores and earned-point spending, but not
-- unused guest daily gifts. New-account guest conversion keeps the exact row.
CREATE OR REPLACE FUNCTION fortune_claim(p_subject text,p_hash text,p_name text)
RETURNS fortune_players LANGUAGE plpgsql AS $$
DECLARE target fortune_players; guest fortune_players; ach text; reward integer; bank integer;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(p_subject,0));
 SELECT * INTO target FROM fortune_players WHERE auth_subject=p_subject FOR UPDATE;
 IF p_hash IS NOT NULL THEN
  SELECT * INTO guest FROM fortune_players WHERE guest_hash=p_hash AND guest_expires>now() AND auth_subject IS NULL FOR UPDATE;
 END IF;
 IF target.id IS NULL AND guest.id IS NOT NULL THEN
  UPDATE fortune_players SET auth_subject=p_subject,guest_hash=NULL,guest_expires=NULL,name=CASE WHEN name='Wanderer' THEN p_name ELSE name END WHERE id=guest.id RETURNING * INTO target;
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
   SELECT target.id,achievement_id,granted_spins,unlocked_at FROM fortune_achievement_grants WHERE player_id=guest.id ON CONFLICT(player_id,achievement_id) DO UPDATE SET unlocked_at=LEAST(fortune_achievement_grants.unlocked_at,EXCLUDED.unlocked_at);
  INSERT INTO fortune_bank_purchases(player_id,request_id,item,cost,created_at)
   SELECT target.id,request_id,item,cost,created_at FROM fortune_bank_purchases WHERE player_id=guest.id ON CONFLICT DO NOTHING;
  UPDATE fortune_players SET room_id=COALESCE(room_id,guest.room_id),
   spent_points=spent_points+GREATEST(0::bigint,guest.spent_points-guest.daily_points_granted),
   daily_points_claimed_at=GREATEST(daily_points_claimed_at,guest.daily_points_claimed_at),
   free_refill_claimed_at=GREATEST(free_refill_claimed_at,guest.free_refill_claimed_at),
   lucky_charm=lucky_charm OR guest.lucky_charm WHERE id=target.id RETURNING * INTO target;
  UPDATE fortune_players SET guest_expires=now() WHERE id=guest.id;
  -- A genuinely newly combined milestone should unlock at merge time, including
  -- its normal one-time reward. Already-earned target/guest ledger entries were
  -- copied above, so no historic award is granted again.
  bank:=target.spin_balance;
  FOREACH ach IN ARRAY fortune_achievements_v3(target.id) LOOP
   IF NOT EXISTS(SELECT 1 FROM fortune_achievement_grants WHERE player_id=target.id AND achievement_id=ach) THEN
    reward:=LEAST(2,24-bank);
    INSERT INTO fortune_achievement_grants(player_id,achievement_id,granted_spins,unlocked_at)
    VALUES(target.id,ach,reward,clock_timestamp()) ON CONFLICT DO NOTHING;
    IF FOUND THEN bank:=bank+reward; END IF;
   END IF;
  END LOOP;
  IF bank<>target.spin_balance THEN
   UPDATE fortune_players SET spin_balance=bank,
    spin_refill_anchor=CASE WHEN bank>=12 THEN NULL ELSE COALESCE(spin_refill_anchor,clock_timestamp()) END
   WHERE id=target.id RETURNING * INTO target;
  END IF;
 END IF;
 RETURN target;
END $$;
