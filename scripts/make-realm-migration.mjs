import fs from 'node:fs';
import {ACHIEVEMENTS} from '../lib/rules.mjs';
import {REALMS,REALM_COSMETICS} from '../lib/realm.mjs';
const v4=fs.readFileSync('db/006_progression.sql','utf8');
const v41=fs.readFileSync('db/007_daily_blessing.sql','utf8');
const functionOf=(source,name)=>source.match(new RegExp('CREATE OR REPLACE FUNCTION '+name+'\\([\\s\\S]*?\\$\\$;'))[0];
const realm=REALMS.map(r=>' WHEN p_points>='+r.points+' THEN '+r.multiplier).reverse().join('\n');
const stats={points:'rounds.points',rounds:'rounds.completed',triples:'spins.triples',ultras:'spins.ultras',jackpots:'spins.jackpots',bonuses:'spins.bonuses',streak:'spins.max_streak',artifacts:'artifacts.found'};
const extra=REALM_COSMETICS.map(x=>x.id);
const list=xs=>xs.map(s=>"'"+s+"'").join(',');
let achievements=functionOf(v4,'fortune_achievements_v3').replace(/SELECT ARRAY_REMOVE\(ARRAY\[[\s\S]*?\],NULL::text\)/,'SELECT ARRAY_REMOVE(ARRAY[\n'+ACHIEVEMENTS.map(a=>" CASE WHEN "+stats[a.key]+">="+a.goal+" THEN '"+a.id+"' END").join(',\n')+'\n ],NULL::text)');
let spin=functionOf(v4,'fortune_spin_v4')
 .replace('fortune_spin_v4','fortune_spin_v5')
 .replace('v_multiplier integer;','v_multiplier integer; v_realm integer;')
 .replace(' IF p_wager>GREATEST',' v_realm:=fortune_realm_multiplier(total);\n IF p_wager>GREATEST')
 .replace('VALUES(p_player,p.room_id,4)','VALUES(p_player,p.room_id,5)')
 .replace('v_free:=v_base*v_multiplier;','v_free:=v_base::bigint*v_multiplier*v_realm;')
 .replace('wager_lost,free_points)','wager_lost,free_points,realm_multiplier)')
 .replace('v_profit,v_lost,v_free)','v_profit,v_lost,v_free,v_realm)')
 .replace('rules_version=4','rules_version=5');
let purchase=functionOf(v4,'fortune_purchase_v3')
 .replace('fortune_purchase_v3(p_player uuid,p_request uuid,p_item text)','fortune_purchase_v4(p_player uuid,p_request uuid,p_item text,p_expected_cost integer)')
 .replace(" IF p_item='spins' THEN cost:=100;"," SELECT COALESCE(SUM(score),0) INTO total FROM fortune_rounds WHERE player_id=p_player;\n IF p_item='spins' THEN cost:=300*fortune_realm_multiplier(total);")
 .replace('cost:=150;','cost:=500*fortune_realm_multiplier(total);')
 .replace(' IF total+p.daily_points_granted-p.spent_points<cost',' IF p_expected_cost IS DISTINCT FROM cost THEN RAISE EXCEPTION \'Shop price changed\'; END IF;\n IF total+p.daily_points_granted-p.spent_points<cost');
let blessing=functionOf(v41,'fortune_claim_blessing').replace('fortune_claim_blessing','fortune_claim_blessing_v2').replace('t timestamptz;','t timestamptz; total bigint;').replace('  UPDATE fortune_players SET daily_points_granted=daily_points_granted+1000,','  SELECT COALESCE(SUM(score),0) INTO total FROM fortune_rounds WHERE player_id=p_player;\n  UPDATE fortune_players SET daily_points_granted=daily_points_granted+1000*fortune_realm_multiplier(total),');
let save=functionOf(v4,'fortune_save_profile')
 .replace(/WHEN 'billionaire' THEN 0 ELSE 999 END/g,"WHEN 'billionaire' THEN 0 "+extra.map(s=>"WHEN '"+s+"' THEN 0").join(' ')+' ELSE 999 END')
 .replace(" IF n<nframe", " IF EXISTS(SELECT 1 FROM (VALUES "+REALM_COSMETICS.map(c=>"('"+c.id+"','"+c.award+"')").join(',')+") k(id,award) WHERE k.id IN (p_avatar,p_frame,p_background) AND NOT(k.award=ANY(unlocked))) THEN RAISE EXCEPTION 'Cosmetic not unlocked'; END IF;\n IF n<nframe")
 .replace("'lantern','storm') THEN RAISE EXCEPTION 'Invalid avatar'","'lantern','storm',"+list(extra)+") THEN RAISE EXCEPTION 'Invalid avatar'");
const baseAv=['nyros','god-sty','moon','feather','orb','relic','crystal','seal','photo','sultan','billionaire','lantern','storm'];
const baseFr=['classic','ember','gold','thunder','celestial','mythic','legend','billionaire'];
const baseBg=['festival','twilight','royal','storm','celestial','mythic','legend','billionaire'];
const checks=[['avatar',baseAv],['frame',baseFr],['background',baseBg]].map(([column,base])=>'ALTER TABLE fortune_players DROP CONSTRAINT IF EXISTS fortune_players_profile_'+column+'_check, ADD CONSTRAINT fortune_players_profile_'+column+'_check CHECK(profile_'+column+' IN ('+list([...base,...extra])+'));').join('\n');
const sql=`-- v0.5: graduated realm score and an expanded achievement and cosmetic catalog.
-- Existing earned totals and claimed cosmetics are retained; history is not rescored.
ALTER TABLE fortune_spins ADD COLUMN IF NOT EXISTS realm_multiplier integer NOT NULL DEFAULT 1 CHECK(realm_multiplier IN (1,3,20,150,1250,10000,80000,250000));
ALTER TABLE fortune_rounds ALTER COLUMN rules_version SET DEFAULT 5;
${checks}
CREATE OR REPLACE FUNCTION fortune_realm_multiplier(p_points bigint)
RETURNS integer LANGUAGE sql IMMUTABLE AS $$
 SELECT CASE
${realm}
 ELSE 1 END;
$$;
${achievements}
-- New historical badges are recognized without retroactive bonus spin duplication.
INSERT INTO fortune_achievement_grants(player_id,achievement_id,granted_spins,unlocked_at)
SELECT p.id,a.id,0,clock_timestamp() FROM fortune_players p CROSS JOIN LATERAL unnest(fortune_achievements_v3(p.id)) a(id)
ON CONFLICT DO NOTHING;
${spin}
${purchase}
${blessing}
${save}
`;
fs.writeFileSync('db/008_realms.sql',sql);
