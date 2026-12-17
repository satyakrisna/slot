CREATE OR REPLACE FUNCTION fortune_spin(p_player uuid,p_round uuid,p_request uuid,p_grid text[])
RETURNS fortune_spins LANGUAGE plpgsql AS $$
DECLARE r fortune_rounds; s fortune_spins; a text; b text; c text; v_points integer; v_match text;
BEGIN
 SELECT * INTO r FROM fortune_rounds WHERE id=p_round AND player_id=p_player FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Round not found'; END IF;
 SELECT * INTO s FROM fortune_spins WHERE round_id=p_round AND request_id=p_request;
 IF FOUND THEN RETURN s; END IF;
 IF r.completed_at IS NOT NULL OR r.turns>=10 THEN RAISE EXCEPTION 'Round complete'; END IF;
 IF cardinality(p_grid) IS DISTINCT FROM 9 OR NOT (p_grid <@ ARRAY['moon','feather','orb','relic','crystal','seal']) THEN RAISE EXCEPTION 'Invalid grid'; END IF;
 a:=p_grid[4]; b:=p_grid[5]; c:=p_grid[6];
 IF a=b AND b=c THEN v_match:='triple'; v_points:=CASE a WHEN 'moon' THEN 100 WHEN 'feather' THEN 150 WHEN 'orb' THEN 300 WHEN 'relic' THEN 500 WHEN 'crystal' THEN 750 WHEN 'seal' THEN 1000 END;
 ELSIF a=b OR b=c OR a=c THEN v_match:='pair'; v_points:=25;
 ELSE v_match:='none'; v_points:=0; END IF;
 INSERT INTO fortune_spins(round_id,turn,request_id,grid,points,match) VALUES(p_round,r.turns+1,p_request,p_grid,v_points,v_match) RETURNING * INTO s;
 UPDATE fortune_rounds SET turns=turns+1,score=score+v_points,completed_at=CASE WHEN turns=9 THEN now() ELSE NULL END WHERE id=p_round;
 IF v_match='triple' THEN INSERT INTO fortune_artifacts(player_id,symbol) VALUES(p_player,a) ON CONFLICT DO NOTHING; END IF;
 RETURN s;
END $$;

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
 UPDATE fortune_players SET auth_subject=p_subject, guest_hash=NULL,guest_expires=NULL,name=p_name WHERE id=guest.id RETURNING * INTO target;
 ELSIF target.id IS NULL THEN
 INSERT INTO fortune_players(auth_subject,name) VALUES(p_subject,p_name) RETURNING * INTO target;
 ELSIF guest.id IS NOT NULL THEN
  -- Resolve duplicate active round without discarding already earned score.
  IF EXISTS (SELECT 1 FROM fortune_rounds WHERE player_id=target.id AND completed_at IS NULL) THEN
   UPDATE fortune_rounds SET completed_at=now() WHERE player_id=guest.id AND completed_at IS NULL;
  END IF;
  UPDATE fortune_rounds SET player_id=target.id WHERE player_id=guest.id;
  INSERT INTO fortune_artifacts(player_id,symbol,first_discovered_at) SELECT target.id,symbol,first_discovered_at FROM fortune_artifacts WHERE player_id=guest.id ON CONFLICT DO NOTHING;
  INSERT INTO fortune_room_members(room_id,player_id) SELECT room_id,target.id FROM fortune_room_members WHERE player_id=guest.id ON CONFLICT DO NOTHING;
  UPDATE fortune_rooms SET host_id=target.id WHERE host_id=guest.id;
  UPDATE fortune_players SET room_id=COALESCE(room_id,guest.room_id) WHERE id=target.id RETURNING * INTO target;
  -- Invalidate the guest cookie, retaining the historical guest row.
  UPDATE fortune_players SET guest_expires=now() WHERE id=guest.id;
 END IF;
 RETURN target;
END $$;
