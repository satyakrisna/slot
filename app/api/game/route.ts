import {neon} from '@neondatabase/serverless';
import {randomBytes,createHash,randomInt} from 'node:crypto';
import {NextRequest,NextResponse} from 'next/server';
import {authConfigured,getAuth} from '@/lib/auth';
import {SYMBOLS,achievementProgress,WAGER_OPTIONS,FINISH_GOAL} from '@/lib/rules.mjs';
import {realmAt,REALM_COSMETICS} from '@/lib/realm.mjs';
import {validateProfilePhoto} from '@/lib/profile-photo.mjs';
export const runtime='nodejs';
const COOKIE='fortune_guest';
const idRegex=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const cleanName=(s:unknown)=>String(s||'Wanderer').trim().slice(0,24)||'Wanderer';
type Row=Record<string,any>;
function database(){if(!process.env.DATABASE_URL)throw new Error('Database unavailable');return neon(process.env.DATABASE_URL)}
async function identity(req:NextRequest,sql:ReturnType<typeof database>){
 const raw=req.cookies.get(COOKIE)?.value;
 const guestHash=raw&&/^[a-f0-9]{64}$/i.test(raw)?hash(raw):null;
 if(authConfigured()){
  const authResult=await getAuth().getSession().catch(()=>null);
  const session=authResult?.data; const error=authResult?.error;
  if(session?.user){const [p]=await sql`SELECT * FROM fortune_claim(${session.user.id},${guestHash},${cleanName(session.user.name)})`;return {p,token:null,registered:true,clear:true};}
  // Auth errors should not prevent users from playing as a guest.
  if(error)console.warn('Managed auth session could not be read');
 }
 if(guestHash){
  const [p]=await sql`SELECT * FROM fortune_players WHERE guest_hash=${guestHash} AND guest_expires>now() AND auth_subject IS NULL`;
  if(p)return {p,token:null,registered:false,clear:false};
 }
 const token=randomBytes(32).toString('hex');
 const [p]=await sql`INSERT INTO fortune_players(guest_hash,guest_expires) VALUES(${hash(token)},now()+interval '30 days') RETURNING *`;
 return {p,token,registered:false,clear:false};
}
async function latest(sql:ReturnType<typeof database>,player:string):Promise<Row|undefined>{
 const [r]=await sql`SELECT id,turns,score,completed_at,room_id,bonus_turns FROM fortune_rounds WHERE player_id=${player} ORDER BY (completed_at IS NULL) DESC,created_at DESC LIMIT 1`;
 return r?{...r,score:numeric(r.score)}:r;
}
async function createRound(sql:ReturnType<typeof database>,p:Row){
 await sql`INSERT INTO fortune_rounds(player_id,room_id) VALUES(${p.id},${p.room_id}) ON CONFLICT(player_id) WHERE completed_at IS NULL DO NOTHING`;
 return latest(sql,p.id);
}
// PostgreSQL bigint values are exact server-side; keep response values numeric for the
// client throughout the safe-integer range. Actual ranking is ordered in Postgres.
function numeric(value:unknown){return Math.min(Number.MAX_SAFE_INTEGER,Math.max(0,Number(value)||0));}
function normalizeSpin(s:Row|null|undefined){return s?{...s,points:numeric(s.points),base_points:numeric(s.base_points??s.points),combo_streak:s.combo_streak??0,combo_multiplier:s.combo_multiplier??1,spin_reward:s.spin_reward??0,achievement_reward:s.achievement_reward??0,unlocked_achievements:s.unlocked_achievements??[],charm_used:!!s.charm_used,charm_rerolled:!!s.charm_rerolled,wager:numeric(s.wager),wager_payout:numeric(s.wager_payout),wager_profit:numeric(s.wager_profit),wager_lost:numeric(s.wager_lost),free_points:numeric(s.free_points??s.points),realm_multiplier:numeric(s.realm_multiplier??1)}:null;}
async function getProfile(sql:ReturnType<typeof database>,playerId:string,own=false){
 const [row]=await sql`SELECT fortune_profile_snapshot(${playerId}::uuid,${own}) AS profile`;
 if(!row?.profile)return null;
 const {stats,unlocks,...fields}=row.profile;
 return {...fields,points:numeric(fields.points),best:numeric(fields.best),achievements:achievementProgress(stats).map(a=>{
  const unlockedAt=unlocks[a.id]??null;
  return {...a,unlocked:unlockedAt!==null,unlockedAt};
 })};
}
function validProfile(body:Row){
 return typeof body.name==='string'&&body.name.length<=24&&body.name.trim().length>0
  &&typeof body.publicName==='boolean'&&typeof body.publicPhoto==='boolean'
  &&['nyros','god-sty','moon','feather','orb','relic','crystal','seal','photo','lantern','storm','sultan','billionaire',...REALM_COSMETICS.map(c=>c.id)].includes(body.avatar)
  &&['classic','ember','gold','thunder','celestial','mythic','legend','billionaire',...REALM_COSMETICS.map(c=>c.id)].includes(body.frame)
  &&['festival','twilight','royal','storm','celestial','mythic','legend','billionaire',...REALM_COSMETICS.map(c=>c.id)].includes(body.background)
  &&(body.photo===null||validateProfilePhoto(body.photo))
  &&(body.photo!==null||(!body.publicPhoto&&body.avatar!=='photo'))
  &&Array.isArray(body.featured)&&body.featured.length<=3&&body.featured.every((id:unknown)=>typeof id==='string'&&id.length<=32)
  &&new Set(body.featured).size===body.featured.length;
}
async function getLeaderboard(sql:ReturnType<typeof database>,playerId:string){
 const leaderboard=await sql`WITH totals AS (SELECT p.id,CASE WHEN p.public_name THEN p.name ELSE 'Festival player '||upper(substr(p.id::text,1,6)) END AS name,CASE WHEN p.profile_avatar='photo' AND NOT p.public_photo THEN 'nyros' ELSE p.profile_avatar END AS avatar,CASE WHEN p.profile_avatar='photo' AND p.public_photo AND p.profile_photo IS NOT NULL THEN md5(p.profile_photo) ELSE NULL END AS photo_version,p.profile_frame AS frame,p.profile_background AS background,(SELECT COUNT(*)::integer FROM fortune_achievement_grants g WHERE g.player_id=p.id) AS achievement_count,COALESCE(SUM(r.score),0)::bigint AS score,COALESCE(MAX(r.score) FILTER(WHERE r.completed_at IS NOT NULL AND r.turns=10+r.bonus_turns),0)::bigint AS best FROM fortune_players p JOIN fortune_rounds r ON r.player_id=p.id WHERE p.auth_subject IS NOT NULL OR p.guest_expires>now() GROUP BY p.id HAVING SUM(r.score)>0), ranked AS (SELECT *,DENSE_RANK() OVER (ORDER BY score DESC)::integer AS rank FROM totals) SELECT * FROM ranked WHERE rank<=40 OR id=${playerId} ORDER BY rank,id LIMIT 100`;
 return leaderboard.map(x=>({id:x.id,name:x.name,score:numeric(x.score),best:numeric(x.best),rank:x.rank,isMe:x.id===playerId,avatar:x.avatar,frame:x.frame,background:x.background,achievementCount:x.achievement_count,photo:x.photo_version?'/api/avatar?id='+x.id+'&v='+x.photo_version:null}));
}
async function state(sql:ReturnType<typeof database>,p:Row,registered:boolean){
 let round=await latest(sql,p.id);if(!round)round=await createRound(sql,p);
 const [rawLast]=round?await sql`SELECT grid,points,match,turn,bonus_awarded,base_points,combo_streak,combo_multiplier,spin_reward,achievement_reward,unlocked_achievements,charm_used,charm_rerolled,wager,wager_payout,wager_profit,wager_lost,free_points,realm_multiplier FROM fortune_spins WHERE round_id=${round.id} ORDER BY turn DESC LIMIT 1`:[];
 const profile=await getProfile(sql,p.id,true);
 if(!profile)throw new Error('Own profile unavailable');
 const summary=profile;
 const artifacts=await sql`SELECT symbol FROM fortune_artifacts WHERE player_id=${p.id}`;
 const [prefs]=await sql`SELECT * FROM fortune_refresh_bank(${p.id}::uuid)`;
 const serverNow=Date.now();
 const nextRefillAt=prefs.spin_balance<12&&prefs.spin_refill_anchor?new Date(new Date(prefs.spin_refill_anchor).getTime()+180_000).toISOString():null;
 const refillDate=prefs.free_refill_claimed_at?new Date(prefs.free_refill_claimed_at).getTime()+86_400_000:0;
 
 const realm=realmAt(summary.points);
 const earnedPoints=summary.points, spentPoints=numeric(prefs.spent_points), dailyPointsGranted=numeric(prefs.daily_points_granted);
 const availablePoints=numeric(earnedPoints+dailyPointsGranted-spentPoints);
 const grantDate=prefs.daily_points_claimed_at?new Date(prefs.daily_points_claimed_at).getTime()+86_400_000:0;
 const nextBlessingDate=Math.max(refillDate,grantDate);
 const blessingAt=nextBlessingDate>serverNow?new Date(nextBlessingDate).toISOString():null;
 const freeRefillAt=blessingAt,dailyGrantAt=blessingAt;
 const goal={points:FINISH_GOAL,completed:earnedPoints>=FINISH_GOAL,completedAt:profile.achievements.find((a:Row)=>a.id==='billion')?.unlockedAt??null};
 const leaderboard=await getLeaderboard(sql,p.id);
 return {player:{name:p.name,registered,points:summary.points,best:summary.best,rounds:summary.rounds,publicName:!!prefs.public_name},round,last:normalizeSpin(rawLast),artifacts:artifacts.map(x=>x.symbol),profile,achievements:profile.achievements,leaderboard,bank:{balance:prefs.spin_balance,capacity:12,rewardCap:24,refillIntervalMs:180_000,nextRefillAt,freeRefillAvailable:prefs.spin_balance<=12&&freeRefillAt===null,freeRefillAt,freeRefillAmount:12},realm,blessing:{availableAt:blessingAt,spinAmount:12,pointAmount:realm.dailyPoints},combo:{streak:prefs.combo_streak,multiplier:Math.max(1,Math.min(3,prefs.combo_streak))},goal,wallet:{earnedPoints,availablePoints,spentPoints,dailyPointsGranted,dailyGrantAvailable:dailyGrantAt===null,dailyGrantAt,dailyGrantAmount:realm.dailyPoints,dailyGrantThreshold:realm.dailyPoints,wagerOptions:WAGER_OPTIONS},shop:{spinPack:{cost:realm.spinCost,amount:3},luckyCharm:{cost:realm.charmCost,active:!!prefs.lucky_charm}},nextSpinAt:null,serverNow,authAvailable:authConfigured()};
}
export async function POST(req:NextRequest){
 try{
  const origin=req.headers.get('origin');if(origin&&origin!==req.nextUrl.origin)return NextResponse.json({error:'Invalid origin'},{status:403});
  if(Number(req.headers.get('content-length')??0)>120_000)return NextResponse.json({error:'Request too large'},{status:413});
  const raw=await req.text();
  if(raw.length>120_000)return NextResponse.json({error:'Request too large'},{status:413});
  let body:Row;
  try{body=JSON.parse(raw)}catch{return NextResponse.json({error:'Invalid JSON'},{status:400});}
  if(!body||typeof body.action!=='string')return NextResponse.json({error:'Invalid request'},{status:400});
  const sql=database();
  if(body.action==='profileDetail'){
   if(typeof body.playerId!=='string'||!idRegex.test(body.playerId))return NextResponse.json({error:'Invalid player'},{status:400});
   const profileDetail=await getProfile(sql,body.playerId,false);
   if(!profileDetail)return NextResponse.json({error:'Player not found'},{status:404});
   return NextResponse.json({profileDetail},{headers:{'Cache-Control':'no-store'}});
  }
  const ident=await identity(req,sql);let p=ident.p;
  const action=body.action;let reveal=null;
  if(action==='rank'){const leaderboard=await getLeaderboard(sql,p.id);return NextResponse.json({leaderboard},{headers:{'Cache-Control':'no-store'}});}
  if(action==='spin'){
   if(!idRegex.test(String(body.requestId)))return NextResponse.json({error:'Invalid spin request'},{status:400});
   const wager=body.wager??0;
   if(typeof wager!=='number'||!WAGER_OPTIONS.includes(wager))return NextResponse.json({error:'Invalid stake'},{status:400});
   // Each grid is independently server-generated, including the potential charm reroll.
   const grid=Array.from({length:9},()=>SYMBOLS[randomInt(SYMBOLS.length)].id);
   const retry=Array.from({length:9},()=>SYMBOLS[randomInt(SYMBOLS.length)].id);
   try{[reveal]=await sql`SELECT * FROM fortune_spin_v5(${p.id}::uuid,${body.requestId}::uuid,${grid}::text[],${retry}::text[],${wager}::bigint)`;}
   catch(e){const msg=e instanceof Error?e.message:'';if(msg.includes('No spins available'))return NextResponse.json({error:'No spins available. Wait for a free refill.'},{status:409});if(msg.includes('Not enough festival points'))return NextResponse.json({error:'Not enough points for this stake.'},{status:409});if(msg.includes('Spin request already used'))return NextResponse.json({error:'Spin request already used.'},{status:409});if(msg.includes('Round complete'))return NextResponse.json({error:'Round has changed. Refresh to resume.'},{status:409});throw e;}
  }else if(action==='claimBlessing'||action==='claimDailyPoints'||action==='claimFreeRefill'){
   const reward=action==='claimDailyPoints'?'points':action==='claimFreeRefill'?'spins':body.reward;
   if(reward!=='points'&&reward!=='spins')return NextResponse.json({error:'Choose spins or points.'},{status:400});
   try{[p]=await sql`SELECT * FROM fortune_claim_blessing_v2(${p.id}::uuid,${reward}::text)`;}
   catch(e){const msg=e instanceof Error?e.message:'';if(msg.includes('Daily blessing already claimed'))return NextResponse.json({error:'God STY: Besok lagi, rakyat jelata!'},{status:409});if(msg.includes('Not enough space for 12 spins'))return NextResponse.json({error:'Spin bank needs room for 12 spins.'},{status:409});throw e;}
  }else if(action==='purchase'){
   if(!['spins','luckyCharm'].includes(body.item)||!idRegex.test(String(body.requestId))||!Number.isInteger(body.expectedCost)||body.expectedCost<=0||body.expectedCost>125000000)return NextResponse.json({error:'Invalid shop request'},{status:400});
   try{[p]=await sql`SELECT * FROM fortune_purchase_v4(${p.id}::uuid,${body.requestId}::uuid,${body.item}::text,${body.expectedCost}::integer)`;}
   catch(e){const msg=e instanceof Error?e.message:'';for(const known of ['Not enough festival points','Not enough space in spin bank','Lucky Charm already active','Purchase request already used','Shop price changed'])if(msg.includes(known))return NextResponse.json({error:known+'.'},{status:409});throw e;}
  }else if(action==='saveProfile'){
   if(!validProfile(body))return NextResponse.json({error:'Invalid profile or photo. Use a square PNG, JPEG or WebP up to 256px and 80KB.'},{status:400});
   try{[p]=await sql`SELECT * FROM fortune_save_profile(${p.id}::uuid,${cleanName(body.name)},${body.publicName},${body.avatar},${body.photo},${body.avatar==='photo'&&!!body.photo},${body.frame},${body.background},${body.featured}::text[])`;}
   catch(e){const msg=e instanceof Error?e.message:'';for(const known of ['Cosmetic not unlocked','Achievement not unlocked','Invalid avatar','Photo required','Invalid photo'])if(msg.includes(known))return NextResponse.json({error:known+'.'},{status:409});throw e;}
  }else if(action==='newRound'){await createRound(sql,p);}
  else if(action==='rename'){[p]=await sql`UPDATE fortune_players SET name=${cleanName(body.name)} WHERE id=${p.id} RETURNING *`;}
  else if(action==='publicName'){[p]=await sql`UPDATE fortune_players SET public_name=${body.enabled===true} WHERE id=${p.id} RETURNING *`;}
  else if(action!=='load')return NextResponse.json({error:'Unknown action'},{status:400});
  const data=await state(sql,p,ident.registered);
  const res=NextResponse.json({...data,reveal:normalizeSpin(reveal)},{headers:{'Cache-Control':'no-store'}});
  if(ident.token)res.cookies.set(COOKIE,ident.token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',maxAge:60*60*24*30,path:'/'});
  if(ident.clear)res.cookies.delete(COOKIE);
  return res;
 }catch(e){console.error('Fortune API unavailable',e instanceof Error?e.name:'Error');return NextResponse.json({error:'The realm is temporarily unavailable. Please try again.'},{status:503});}
}
