-- Profile cosmetics, bounded optional raster photos, and public-safe profile projections.
ALTER TABLE fortune_players ADD COLUMN IF NOT EXISTS profile_avatar text NOT NULL DEFAULT 'nyros' CHECK(profile_avatar IN ('nyros','god-sty','moon','feather','orb','relic','crystal','seal','photo'));
ALTER TABLE fortune_players ADD COLUMN IF NOT EXISTS profile_photo text CHECK(profile_photo IS NULL OR length(profile_photo)<=109250);
ALTER TABLE fortune_players ADD COLUMN IF NOT EXISTS public_photo boolean NOT NULL DEFAULT false;
ALTER TABLE fortune_players ADD COLUMN IF NOT EXISTS profile_frame text NOT NULL DEFAULT 'classic' CHECK(profile_frame IN ('classic','ember','gold','thunder','celestial'));
ALTER TABLE fortune_players ADD COLUMN IF NOT EXISTS profile_background text NOT NULL DEFAULT 'festival' CHECK(profile_background IN ('festival','twilight','royal','storm','celestial'));
ALTER TABLE fortune_players ADD COLUMN IF NOT EXISTS profile_featured text[] NOT NULL DEFAULT '{}' CHECK(cardinality(profile_featured)<=3);

-- Repair dates of legacy grants backfilled by 004 from the historical events, where
-- the original qualifying events can be established. Never fabricate a new unlock.
WITH spin_events AS (
 SELECT r.player_id,s.created_at,s.match,s.points,COALESCE(s.base_points,s.points) base,s.bonus_awarded,s.spin_reward,
 SUM(s.points) OVER(PARTITION BY r.player_id ORDER BY s.created_at,s.id ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) running_points
 FROM fortune_spins s JOIN fortune_rounds r ON r.id=s.round_id
), dates AS (
 SELECT player_id,'first-match' achievement_id,MIN(created_at) unlocked_at FROM spin_events WHERE points>=25 GROUP BY player_id
 UNION ALL SELECT player_id,'triple',MIN(created_at) FROM spin_events WHERE match='triple' GROUP BY player_id
 UNION ALL SELECT player_id,'ultra',MIN(created_at) FROM spin_events WHERE match='triple' AND base IN (500,750) GROUP BY player_id
 UNION ALL SELECT player_id,'rampage',MIN(created_at) FROM spin_events WHERE match='triple' AND base=1000 GROUP BY player_id
 UNION ALL SELECT player_id,'bonus',MIN(created_at) FROM spin_events WHERE bonus_awarded+spin_reward>0 GROUP BY player_id
 UNION ALL SELECT player_id,'thousand',MIN(created_at) FROM spin_events WHERE running_points>=1000 GROUP BY player_id
 UNION ALL SELECT player_id,'round',MIN(completed_at) FROM fortune_rounds WHERE completed_at IS NOT NULL AND turns=10+bonus_turns GROUP BY player_id
 UNION ALL SELECT player_id,'collection',MAX(first_discovered_at) FROM fortune_artifacts GROUP BY player_id HAVING COUNT(*)>=6
)
UPDATE fortune_achievement_grants g SET unlocked_at=d.unlocked_at FROM dates d
WHERE d.player_id=g.player_id AND d.achievement_id=g.achievement_id AND d.unlocked_at<g.unlocked_at;

-- Keep unlock validation transactional and backed by earned achievement IDs. Public
-- photo remains off until a separate affirmative user setting is supplied.
CREATE OR REPLACE FUNCTION fortune_save_profile(p_player uuid,p_name text,p_public_name boolean,p_avatar text,p_photo text,p_public_photo boolean,p_frame text,p_background text,p_featured text[])
RETURNS fortune_players LANGUAGE plpgsql AS $$
DECLARE p fortune_players; unlocked text[]; n integer; nframe integer; nbackground integer;
BEGIN
 SELECT * INTO p FROM fortune_players WHERE id=p_player FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Player not found'; END IF;
 SELECT COALESCE(array_agg(achievement_id),'{}'::text[]) INTO unlocked FROM fortune_achievement_grants WHERE player_id=p_player;
 n:=cardinality(unlocked);
 nframe:=CASE p_frame WHEN 'classic' THEN 0 WHEN 'ember' THEN 2 WHEN 'gold' THEN 4 WHEN 'thunder' THEN 6 WHEN 'celestial' THEN 8 ELSE 999 END;
 nbackground:=CASE p_background WHEN 'festival' THEN 0 WHEN 'twilight' THEN 2 WHEN 'royal' THEN 4 WHEN 'storm' THEN 6 WHEN 'celestial' THEN 8 ELSE 999 END;
 IF n<nframe OR n<nbackground THEN RAISE EXCEPTION 'Cosmetic not unlocked'; END IF;
 IF p_featured IS NULL OR cardinality(p_featured)>3 OR NOT (p_featured <@ unlocked) OR cardinality(p_featured)<>(SELECT COUNT(DISTINCT x) FROM unnest(p_featured) x) THEN RAISE EXCEPTION 'Achievement not unlocked'; END IF;
 IF p_avatar IS NULL OR p_avatar NOT IN ('nyros','god-sty','moon','feather','orb','relic','crystal','seal','photo') THEN RAISE EXCEPTION 'Invalid avatar'; END IF;
 IF p_photo IS NULL AND (p_avatar='photo' OR p_public_photo) THEN RAISE EXCEPTION 'Photo required'; END IF;
 IF p_photo IS NOT NULL AND (length(p_photo)>109250 OR p_photo NOT SIMILAR TO 'data:image/(png|jpeg|webp);base64,%') THEN RAISE EXCEPTION 'Invalid photo'; END IF;
 UPDATE fortune_players SET name=p_name,public_name=p_public_name,profile_avatar=p_avatar,profile_photo=p_photo,public_photo=p_public_photo,profile_frame=p_frame,profile_background=p_background,profile_featured=p_featured WHERE id=p_player RETURNING * INTO p;
 RETURN p;
END $$;

-- Only exposed data is selected, not authentication subjects or guest credentials.
-- p_private is supplied by the server exclusively for its authenticated own-player
-- lookup. Public lookups exclude expired guests and suppress unshared names/photos.
CREATE OR REPLACE FUNCTION fortune_profile_snapshot(p_player uuid,p_private boolean)
RETURNS jsonb LANGUAGE sql STABLE AS $$
 SELECT jsonb_build_object(
  'id',p.id,'name',CASE WHEN p_private OR p.public_name THEN p.name ELSE 'Festival player '||upper(substr(p.id::text,1,6)) END,
  'publicName',p.public_name,'publicPhoto',p.public_photo,
  'avatar',CASE WHEN p.profile_avatar='photo' AND NOT (p_private OR p.public_photo) THEN 'nyros' ELSE p.profile_avatar END,
  'photo',CASE WHEN p_private OR (p.public_photo AND p.profile_avatar='photo') THEN p.profile_photo ELSE NULL END,
  'frame',p.profile_frame,'background',p.profile_background,'featured',p.profile_featured,
  'points',scores.points,'best',scores.best,'rounds',scores.rounds,
  'stats',jsonb_build_object('points',scores.points,'rounds',scores.rounds,'triples',spins.triples,'ultras',spins.ultras,'jackpots',spins.jackpots,'bonuses',spins.bonuses,'artifacts',artifacts.total),
  'achievementCount',grants.total,'unlocks',grants.entries
 )
 FROM fortune_players p
 CROSS JOIN LATERAL (SELECT COALESCE(SUM(score),0)::integer points,COALESCE(MAX(score) FILTER(WHERE completed_at IS NOT NULL AND turns=10+bonus_turns),0)::integer best,COUNT(*) FILTER(WHERE completed_at IS NOT NULL AND turns=10+bonus_turns)::integer rounds FROM fortune_rounds WHERE player_id=p.id) scores
 CROSS JOIN LATERAL (SELECT COUNT(*) FILTER(WHERE s.match='triple')::integer triples,COUNT(*) FILTER(WHERE s.match='triple' AND COALESCE(s.base_points,s.points) IN (500,750))::integer ultras,COUNT(*) FILTER(WHERE s.match='triple' AND COALESCE(s.base_points,s.points)=1000)::integer jackpots,COALESCE(SUM(s.bonus_awarded+s.spin_reward),0)::integer bonuses FROM fortune_spins s JOIN fortune_rounds r ON r.id=s.round_id WHERE r.player_id=p.id) spins
 CROSS JOIN LATERAL (SELECT COUNT(*)::integer total FROM fortune_artifacts WHERE player_id=p.id) artifacts
 CROSS JOIN LATERAL (SELECT COUNT(*)::integer total,COALESCE(jsonb_object_agg(achievement_id,unlocked_at),'{}'::jsonb) entries FROM fortune_achievement_grants WHERE player_id=p.id) grants
 WHERE p.id=p_player AND (p_private OR p.auth_subject IS NOT NULL OR p.guest_expires>now());
$$;

-- New-account guest conversions retain the same player row and cosmetics. Existing
-- accounts retain their own profile; merged guest private photos are never copied.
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
   spent_points=spent_points+guest.spent_points,
   free_refill_claimed_at=GREATEST(free_refill_claimed_at,guest.free_refill_claimed_at),
   lucky_charm=lucky_charm OR guest.lucky_charm WHERE id=target.id RETURNING * INTO target;
  UPDATE fortune_players SET guest_expires=now() WHERE id=guest.id;
 END IF;
 RETURN target;
END $$;
