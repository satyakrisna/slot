-- v0.5: graduated realm score and an expanded achievement and cosmetic catalog.
-- Existing earned totals and claimed cosmetics are retained; history is not rescored.
ALTER TABLE fortune_spins ADD COLUMN IF NOT EXISTS realm_multiplier integer NOT NULL DEFAULT 1 CHECK(realm_multiplier IN (1,3,20,150,1250,10000,80000,250000));
ALTER TABLE fortune_rounds ALTER COLUMN rules_version SET DEFAULT 5;
ALTER TABLE fortune_players DROP CONSTRAINT IF EXISTS fortune_players_profile_avatar_check, ADD CONSTRAINT fortune_players_profile_avatar_check CHECK(profile_avatar IN ('nyros','god-sty','moon','feather','orb','relic','crystal','seal','photo','sultan','billionaire','lantern','storm','jade','tide','emberlord','sakura','lunar','nebula','solar','crystal-knight','obsidian'));
ALTER TABLE fortune_players DROP CONSTRAINT IF EXISTS fortune_players_profile_frame_check, ADD CONSTRAINT fortune_players_profile_frame_check CHECK(profile_frame IN ('classic','ember','gold','thunder','celestial','mythic','legend','billionaire','jade','tide','emberlord','sakura','lunar','nebula','solar','crystal-knight','obsidian'));
ALTER TABLE fortune_players DROP CONSTRAINT IF EXISTS fortune_players_profile_background_check, ADD CONSTRAINT fortune_players_profile_background_check CHECK(profile_background IN ('festival','twilight','royal','storm','celestial','mythic','legend','billionaire','jade','tide','emberlord','sakura','lunar','nebula','solar','crystal-knight','obsidian'));
CREATE OR REPLACE FUNCTION fortune_realm_multiplier(p_points bigint)
RETURNS integer LANGUAGE sql IMMUTABLE AS $$
 SELECT CASE
 WHEN p_points>=1000000000 THEN 250000
 WHEN p_points>=500000000 THEN 250000
 WHEN p_points>=100000000 THEN 80000
 WHEN p_points>=10000000 THEN 10000
 WHEN p_points>=1000000 THEN 1250
 WHEN p_points>=100000 THEN 150
 WHEN p_points>=10000 THEN 20
 WHEN p_points>=1000 THEN 3
 WHEN p_points>=0 THEN 1
 ELSE 1 END;
$$;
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
 CASE WHEN rounds.completed>=50 THEN 'rounds-50' END,
 CASE WHEN rounds.points>=250 THEN 'points-250' END,
 CASE WHEN rounds.points>=2500 THEN 'points-2500' END,
 CASE WHEN rounds.points>=5000 THEN 'points-5000' END,
 CASE WHEN rounds.points>=25000 THEN 'points-25000' END,
 CASE WHEN rounds.points>=50000 THEN 'points-50000' END,
 CASE WHEN rounds.points>=250000 THEN 'points-250000' END,
 CASE WHEN rounds.points>=500000 THEN 'points-500000' END,
 CASE WHEN rounds.points>=2500000 THEN 'points-2500000' END,
 CASE WHEN rounds.points>=5000000 THEN 'points-5000000' END,
 CASE WHEN rounds.points>=25000000 THEN 'points-25000000' END,
 CASE WHEN rounds.points>=50000000 THEN 'points-50000000' END,
 CASE WHEN rounds.points>=250000000 THEN 'points-250000000' END,
 CASE WHEN rounds.points>=500000000 THEN 'points-500000000' END,
 CASE WHEN rounds.points>=750000000 THEN 'points-750000000' END,
 CASE WHEN spins.triples>=5 THEN 'triples-5' END,
 CASE WHEN spins.triples>=10 THEN 'triples-10' END,
 CASE WHEN spins.triples>=25 THEN 'triples-25' END,
 CASE WHEN spins.triples>=50 THEN 'triples-50' END,
 CASE WHEN spins.ultras>=3 THEN 'ultras-3' END,
 CASE WHEN spins.ultras>=10 THEN 'ultras-10' END,
 CASE WHEN spins.jackpots>=2 THEN 'jackpots-2' END,
 CASE WHEN spins.jackpots>=5 THEN 'jackpots-5' END,
 CASE WHEN rounds.completed>=5 THEN 'rounds-5' END,
 CASE WHEN rounds.completed>=10 THEN 'rounds-10' END,
 CASE WHEN rounds.completed>=25 THEN 'rounds-25' END,
 CASE WHEN spins.max_streak>=7 THEN 'streak-7' END,
 CASE WHEN artifacts.found>=3 THEN 'artifacts-3' END,
 CASE WHEN spins.bonuses>=10 THEN 'bonuses-10' END
 ],NULL::text) FROM rounds,spins,artifacts;
$$;
-- New historical badges are recognized without retroactive bonus spin duplication.
INSERT INTO fortune_achievement_grants(player_id,achievement_id,granted_spins,unlocked_at)
SELECT p.id,a.id,0,clock_timestamp() FROM fortune_players p CROSS JOIN LATERAL unnest(fortune_achievements_v3(p.id)) a(id)
ON CONFLICT DO NOTHING;
CREATE OR REPLACE FUNCTION fortune_spin_v5(p_player uuid,p_request uuid,p_grid text[],p_retry_grid text[],p_wager bigint)
RETURNS fortune_spins LANGUAGE plpgsql AS $$
DECLARE
 p fortune_players; r fortune_rounds; s fortune_spins; a text; b text; c text; v_grid text[]:=p_grid;
 v_base integer; v_points bigint; v_free bigint; v_payout bigint:=0; v_profit bigint:=0; v_lost bigint:=0; total bigint; v_match text; v_reward integer:=0; v_streak integer; v_multiplier integer; v_realm integer;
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
 v_realm:=fortune_realm_multiplier(total);
 IF p_wager>GREATEST(0::bigint,total+p.daily_points_granted-p.spent_points) THEN RAISE EXCEPTION 'Not enough festival points'; END IF;
 IF p.spin_balance<1 THEN RAISE EXCEPTION 'No spins available'; END IF;
 IF cardinality(p_grid) IS DISTINCT FROM 9 OR NOT (p_grid <@ ARRAY['moon','feather','orb','relic','crystal','seal'])
   OR cardinality(p_retry_grid) IS DISTINCT FROM 9 OR NOT (p_retry_grid <@ ARRAY['moon','feather','orb','relic','crystal','seal']) THEN RAISE EXCEPTION 'Invalid grid'; END IF;
 SELECT * INTO r FROM fortune_rounds WHERE player_id=p_player AND completed_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN
  INSERT INTO fortune_rounds(player_id,room_id,rules_version) VALUES(p_player,p.room_id,5) RETURNING * INTO r;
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
 v_multiplier:=GREATEST(1,LEAST(3,v_streak)); v_free:=v_base::bigint*v_multiplier*v_realm;
 v_payout:=p_wager*v_base/25;
 v_profit:=GREATEST(0,v_payout-p_wager);
 v_lost:=GREATEST(0,p_wager-v_payout);
 v_points:=v_free+v_profit;
 bank:=p.spin_balance-1;
 v_reward:=LEAST(v_reward,24-bank); bank:=bank+v_reward;
 INSERT INTO fortune_spins(round_id,turn,request_id,grid,points,match,base_points,combo_streak,combo_multiplier,spin_reward,charm_used,charm_rerolled,wager,wager_payout,wager_profit,wager_lost,free_points,realm_multiplier)
 VALUES(r.id,r.turns+1,p_request,v_grid,v_points,v_match,v_base,v_streak,v_multiplier,v_reward,charm_used,charm_rerolled,p_wager,v_payout,v_profit,v_lost,v_free,v_realm)
 RETURNING * INTO s;
 UPDATE fortune_rounds SET turns=turns+1,rules_version=5,score=score+v_points,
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
CREATE OR REPLACE FUNCTION fortune_purchase_v4(p_player uuid,p_request uuid,p_item text,p_expected_cost integer)
RETURNS fortune_players LANGUAGE plpgsql AS $$
DECLARE p fortune_players; purchase fortune_bank_purchases; total bigint; cost integer;
BEGIN
 p:=fortune_refresh_bank(p_player);
 SELECT * INTO purchase FROM fortune_bank_purchases WHERE player_id=p_player AND request_id=p_request;
 IF FOUND THEN
  IF purchase.item<>p_item THEN RAISE EXCEPTION 'Purchase request already used'; END IF;
  RETURN p;
 END IF;
 SELECT COALESCE(SUM(score),0) INTO total FROM fortune_rounds WHERE player_id=p_player;
 IF p_item='spins' THEN cost:=300*fortune_realm_multiplier(total);
  IF p.spin_balance>21 THEN RAISE EXCEPTION 'Not enough space in spin bank'; END IF;
 ELSIF p_item='luckyCharm' THEN cost:=500*fortune_realm_multiplier(total);
  IF p.lucky_charm THEN RAISE EXCEPTION 'Lucky Charm already active'; END IF;
 ELSE RAISE EXCEPTION 'Unknown shop item';
 END IF;
 SELECT COALESCE(SUM(score),0) INTO total FROM fortune_rounds WHERE player_id=p_player;
 IF p_expected_cost IS DISTINCT FROM cost THEN RAISE EXCEPTION 'Shop price changed'; END IF;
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
CREATE OR REPLACE FUNCTION fortune_claim_blessing_v2(p_player uuid,p_reward text)
RETURNS fortune_players LANGUAGE plpgsql AS $$
DECLARE p fortune_players; t timestamptz; total bigint;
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
  SELECT COALESCE(SUM(score),0) INTO total FROM fortune_rounds WHERE player_id=p_player;
  UPDATE fortune_players SET daily_points_granted=daily_points_granted+1000*fortune_realm_multiplier(total),daily_points_claimed_at=t
  WHERE id=p_player RETURNING * INTO p;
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
 nframe:=CASE p_frame WHEN 'classic' THEN 0 WHEN 'ember' THEN 2 WHEN 'gold' THEN 4 WHEN 'thunder' THEN 6 WHEN 'celestial' THEN 8 WHEN 'mythic' THEN 10 WHEN 'legend' THEN 14 WHEN 'billionaire' THEN 0 WHEN 'jade' THEN 0 WHEN 'tide' THEN 0 WHEN 'emberlord' THEN 0 WHEN 'sakura' THEN 0 WHEN 'lunar' THEN 0 WHEN 'nebula' THEN 0 WHEN 'solar' THEN 0 WHEN 'crystal-knight' THEN 0 WHEN 'obsidian' THEN 0 ELSE 999 END;
 nbackground:=CASE p_background WHEN 'festival' THEN 0 WHEN 'twilight' THEN 2 WHEN 'royal' THEN 4 WHEN 'storm' THEN 6 WHEN 'celestial' THEN 8 WHEN 'mythic' THEN 10 WHEN 'legend' THEN 14 WHEN 'billionaire' THEN 0 WHEN 'jade' THEN 0 WHEN 'tide' THEN 0 WHEN 'emberlord' THEN 0 WHEN 'sakura' THEN 0 WHEN 'lunar' THEN 0 WHEN 'nebula' THEN 0 WHEN 'solar' THEN 0 WHEN 'crystal-knight' THEN 0 WHEN 'obsidian' THEN 0 ELSE 999 END;
 IF EXISTS(SELECT 1 FROM (VALUES ('jade','points-2500'),('tide','ten-thousand'),('emberlord','points-50000'),('sakura','points-250000'),('lunar','million'),('nebula','points-5000000'),('solar','points-25000000'),('crystal-knight','hundred-million'),('obsidian','points-500000000')) k(id,award) WHERE k.id IN (p_avatar,p_frame,p_background) AND NOT(k.award=ANY(unlocked))) THEN RAISE EXCEPTION 'Cosmetic not unlocked'; END IF;
 IF n<nframe OR n<nbackground OR ((p_frame='billionaire' OR p_background='billionaire') AND NOT ('billion'=ANY(unlocked))) OR (p_avatar='sultan' AND NOT ('million'=ANY(unlocked))) OR (p_avatar='billionaire' AND NOT ('billion'=ANY(unlocked))) OR (p_avatar='lantern' AND NOT ('streak-3'=ANY(unlocked))) OR (p_avatar='storm' AND NOT ('ultra'=ANY(unlocked))) THEN RAISE EXCEPTION 'Cosmetic not unlocked'; END IF;
 IF p_featured IS NULL OR cardinality(p_featured)>3 OR NOT (p_featured <@ unlocked) OR cardinality(p_featured)<>(SELECT COUNT(DISTINCT x) FROM unnest(p_featured) x) THEN RAISE EXCEPTION 'Achievement not unlocked'; END IF;
 IF p_avatar IS NULL OR p_avatar NOT IN ('nyros','god-sty','moon','feather','orb','relic','crystal','seal','photo','sultan','billionaire','lantern','storm','jade','tide','emberlord','sakura','lunar','nebula','solar','crystal-knight','obsidian') THEN RAISE EXCEPTION 'Invalid avatar'; END IF;
 IF p_photo IS NULL AND (p_avatar='photo' OR p_public_photo) THEN RAISE EXCEPTION 'Photo required'; END IF;
 IF p_photo IS NOT NULL AND (length(p_photo)>109250 OR p_photo NOT SIMILAR TO 'data:image/(png|jpeg|webp);base64,%') THEN RAISE EXCEPTION 'Invalid photo'; END IF;
 UPDATE fortune_players SET name=p_name,public_name=p_public_name,profile_avatar=p_avatar,profile_photo=p_photo,public_photo=p_public_photo,profile_frame=p_frame,profile_background=p_background,profile_featured=p_featured WHERE id=p_player RETURNING * INTO p;
 RETURN p;
END $$;
