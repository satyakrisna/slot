-- Isolated test branch only. Synthetic test account is never a real or public profile.
DO $$
DECLARE p fortune_players; target fortune_players; guest fortune_players; claimed fortune_players; priv jsonb; pub jsonb;
 subject text:='profile-test-subject-'||gen_random_uuid();
 photo text:='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAALUlEQVR4nGM0yjvBQEvARFPTRy0YtWDUglELRi0YtWDUglELRi0YtWDUAioCAJrIAajCdRmyAAAAAElFTkSuQmCC';
 ts timestamptz:=now()-interval '2 days';
BEGIN
 INSERT INTO fortune_players(guest_hash,guest_expires) VALUES('profile-test-'||gen_random_uuid(),now()+interval '1 day') RETURNING * INTO p;
 IF (fortune_profile_snapshot(p.id,true)->>'avatar')<>'nyros' THEN RAISE EXCEPTION 'Default avatar missing'; END IF;
 BEGIN
  PERFORM fortune_save_profile(p.id,'Private test',false,'photo',photo,false,'ember','festival','{}');
  RAISE EXCEPTION 'Locked frame accepted';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'Cosmetic not unlocked' THEN RAISE; END IF; END;
 BEGIN
  PERFORM fortune_save_profile(p.id,'Private test',false,'nyros',NULL,false,'classic','festival',ARRAY['rampage']);
  RAISE EXCEPTION 'Locked featured achievement accepted';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'Achievement not unlocked' THEN RAISE; END IF; END;
 INSERT INTO fortune_achievement_grants(player_id,achievement_id,granted_spins,unlocked_at) VALUES
 (p.id,'first-match',0,ts),(p.id,'triple',0,ts);
 p:=fortune_save_profile(p.id,'Private test',false,'photo',photo,false,'ember','twilight',ARRAY['first-match','triple']);
 priv:=fortune_profile_snapshot(p.id,true);pub:=fortune_profile_snapshot(p.id,false);
 IF priv->>'name'<>'Private test' OR priv->>'photo' IS DISTINCT FROM photo OR priv->>'avatar'<>'photo' THEN RAISE EXCEPTION 'Own profile missing private details'; END IF;
 IF pub->>'name'='Private test' OR pub->>'photo' IS NOT NULL OR pub->>'avatar'<>'nyros' THEN RAISE EXCEPTION 'Private fields leaked'; END IF;
 IF pub ? 'guest_hash' OR pub ? 'auth_subject' OR priv ? 'guest_hash' OR priv ? 'auth_subject' THEN RAISE EXCEPTION 'Credentials leaked'; END IF;
 IF (pub->>'achievementCount')::integer<>2 OR (pub->'unlocks'->>'first-match')::timestamptz<>ts OR pub->>'frame'<>'ember' OR pub->>'background'<>'twilight' OR jsonb_array_length(pub->'featured')<>2 THEN RAISE EXCEPTION 'Achievement metadata missing'; END IF;
 p:=fortune_save_profile(p.id,'Public test',true,'photo',photo,true,'ember','twilight',ARRAY['first-match']);
 pub:=fortune_profile_snapshot(p.id,false);
 IF pub->>'name'<>'Public test' OR pub->>'photo' IS DISTINCT FROM photo OR pub->>'avatar'<>'photo' THEN RAISE EXCEPTION 'Opted in profile missing'; END IF;
 p:=fortune_save_profile(p.id,'Public test',true,'god-sty',photo,true,'ember','twilight','{}');
 pub:=fortune_profile_snapshot(p.id,false);
 IF pub->>'photo' IS NOT NULL OR pub->>'avatar'<>'god-sty' THEN RAISE EXCEPTION 'Stock avatar leaked stored photo'; END IF;
 p:=fortune_save_profile(p.id,'Private test',false,'god-sty',NULL,false,'ember','twilight','{}');
 pub:=fortune_profile_snapshot(p.id,false);
 IF pub->>'photo' IS NOT NULL OR pub->>'avatar'<>'god-sty' THEN RAISE EXCEPTION 'Photo removal failed'; END IF;
 UPDATE fortune_players SET guest_expires=now() WHERE id=p.id;
 IF fortune_profile_snapshot(p.id,false) IS NOT NULL THEN RAISE EXCEPTION 'Expired guest exposed'; END IF;
 -- Guest signup retains its own customized name, cosmetics, and privacy settings.
 INSERT INTO fortune_players(guest_hash,guest_expires) VALUES('profile-test-'||gen_random_uuid(),now()+interval '1 day') RETURNING * INTO guest;
 guest:=fortune_save_profile(guest.id,'Saved guest',false,'god-sty',photo,false,'classic','festival','{}');
 target:=fortune_claim(subject,guest.guest_hash,'Auth Account Name');
 IF target.id<>guest.id OR target.name<>'Saved guest' OR target.profile_avatar<>'god-sty' OR target.profile_photo IS DISTINCT FROM photo OR target.public_photo THEN RAISE EXCEPTION 'New signup lost guest profile'; END IF;
 -- Existing account settings win on merge; never copy the new guest private photo.
 target:=fortune_save_profile(target.id,'Saved account',true,'seal',NULL,false,'classic','festival','{}');
 INSERT INTO fortune_players(guest_hash,guest_expires) VALUES('profile-test-'||gen_random_uuid(),now()+interval '1 day') RETURNING * INTO guest;
 guest:=fortune_save_profile(guest.id,'Another guest',false,'photo',photo,false,'classic','festival','{}');
 claimed:=fortune_claim(subject,guest.guest_hash,'Auth Account Name');
 IF claimed.id<>target.id OR claimed.profile_avatar<>'seal' OR claimed.profile_photo IS NOT NULL OR claimed.name<>'Saved account' THEN RAISE EXCEPTION 'Existing profile overwritten on merge'; END IF;
 INSERT INTO fortune_achievement_grants(player_id,achievement_id,granted_spins,unlocked_at) VALUES
 (target.id,'first-match',0,ts),(target.id,'triple',0,ts),(target.id,'round',0,ts),(target.id,'bonus',0,ts);
 BEGIN
  PERFORM fortune_save_profile(target.id,'Saved account',true,'seal',NULL,false,'gold','royal',ARRAY['first-match','triple','round','bonus']);
  RAISE EXCEPTION 'More than three featured achievements accepted';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'Achievement not unlocked' THEN RAISE; END IF; END;
 target:=fortune_save_profile(target.id,'Saved account',true,'seal',NULL,false,'gold','royal',ARRAY['first-match','triple','round']);
 IF cardinality(target.profile_featured)<>3 OR target.profile_frame<>'gold' THEN RAISE EXCEPTION 'Three features rejected'; END IF;
 RAISE NOTICE 'Profile integration assertions passed';
END $$;
