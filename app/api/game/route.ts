import {neon} from '@neondatabase/serverless';
import {randomBytes,createHash,randomInt} from 'node:crypto';
import {NextRequest,NextResponse} from 'next/server';
import {authConfigured,getAuth} from '@/lib/auth';
import {SYMBOLS,achievementProgress} from '@/lib/rules.mjs';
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
async function latest(sql:ReturnType<typeof database>,player:string){
 const [r]=await sql`SELECT id,turns,score,completed_at,room_id,bonus_turns FROM fortune_rounds WHERE player_id=${player} ORDER BY (completed_at IS NULL) DESC,created_at DESC LIMIT 1`;
 return r;
}
async function createRound(sql:ReturnType<typeof database>,p:Row){
 await sql`INSERT INTO fortune_rounds(player_id,room_id) VALUES(${p.id},${p.room_id}) ON CONFLICT(player_id) WHERE completed_at IS NULL DO NOTHING`;
 return latest(sql,p.id);
}
async function state(sql:ReturnType<typeof database>,p:Row,registered:boolean){
 let round=await latest(sql,p.id);if(!round)round=await createRound(sql,p);
 const [last]=round?await sql`SELECT grid,points,match,turn,bonus_awarded FROM fortune_spins WHERE round_id=${round.id} ORDER BY turn DESC LIMIT 1`:[];
 const [summary]=await sql`SELECT COALESCE(SUM(score),0)::integer AS points,COALESCE(MAX(score) FILTER(WHERE completed_at IS NOT NULL AND turns=10+bonus_turns),0)::integer AS best,COUNT(*) FILTER(WHERE completed_at IS NOT NULL AND turns=10+bonus_turns)::integer AS rounds FROM fortune_rounds WHERE player_id=${p.id}`;
 const artifacts=await sql`SELECT symbol FROM fortune_artifacts WHERE player_id=${p.id}`;
 const [stats]=await sql`SELECT COUNT(*) FILTER(WHERE s.match='triple')::integer AS triples,COUNT(*) FILTER(WHERE s.match='triple' AND s.points IN (500,750))::integer AS ultras,COUNT(*) FILTER(WHERE s.match='triple' AND s.points=1000)::integer AS jackpots,COALESCE(SUM(s.bonus_awarded),0)::integer AS bonuses FROM fortune_spins s JOIN fortune_rounds r ON r.id=s.round_id WHERE r.player_id=${p.id}`;
 const [prefs]=await sql`SELECT next_spin_at,public_name FROM fortune_players WHERE id=${p.id}`;
 const leaderboard=await sql`WITH totals AS (SELECT p.id,CASE WHEN p.public_name THEN p.name ELSE 'Festival player '||upper(substr(p.id::text,1,6)) END AS name,COALESCE(SUM(r.score),0)::integer AS score,COALESCE(MAX(r.score) FILTER(WHERE r.completed_at IS NOT NULL AND r.turns=10+r.bonus_turns),0)::integer AS best FROM fortune_players p JOIN fortune_rounds r ON r.player_id=p.id WHERE p.auth_subject IS NOT NULL OR p.guest_expires>now() GROUP BY p.id HAVING SUM(r.score)>0), ranked AS (SELECT *,DENSE_RANK() OVER (ORDER BY score DESC)::integer AS rank FROM totals) SELECT * FROM ranked WHERE rank<=40 OR id=${p.id} ORDER BY rank,id LIMIT 100`;
 return {player:{name:p.name,registered,points:summary.points,best:summary.best,rounds:summary.rounds,publicName:!!prefs.public_name},round,last:last||null,artifacts:artifacts.map(x=>x.symbol),achievements:achievementProgress({...stats,points:summary.points,rounds:summary.rounds,artifacts:artifacts.length}),leaderboard:leaderboard.map(x=>({name:x.name,score:x.score,best:x.best,rank:x.rank,isMe:x.id===p.id})),nextSpinAt:prefs.next_spin_at||null,serverNow:Date.now(),authAvailable:authConfigured()};
}
export async function POST(req:NextRequest){
 try{
  const origin=req.headers.get('origin');if(origin&&origin!==req.nextUrl.origin)return NextResponse.json({error:'Invalid origin'},{status:403});
  const body=await req.json();
  if(!body||typeof body.action!=='string')return NextResponse.json({error:'Invalid request'},{status:400});
  const sql=database();
  const ident=await identity(req,sql);let p=ident.p;
  const action=body.action;let reveal=null;
  if(action==='spin'){
   if(!idRegex.test(String(body.roundId))||!idRegex.test(String(body.requestId)))return NextResponse.json({error:'Invalid round or request'},{status:400});
   const grid=Array.from({length:9},()=>SYMBOLS[randomInt(SYMBOLS.length)].id);
   try{[reveal]=await sql`SELECT * FROM fortune_spin_v2(${p.id}::uuid,${body.roundId}::uuid,${body.requestId}::uuid,${grid}::text[])`;}
   catch(e){if(e instanceof Error&&e.message.includes('Spin cooldown'))return NextResponse.json({error:'Please wait for the next free turn.'},{status:429});console.warn('Spin rejected');return NextResponse.json({error:'Round has changed. Refresh to resume.'},{status:409});}
  }else if(action==='newRound'){await createRound(sql,p);}
  else if(action==='rename'){[p]=await sql`UPDATE fortune_players SET name=${cleanName(body.name)} WHERE id=${p.id} RETURNING *`;}
  else if(action==='publicName'){[p]=await sql`UPDATE fortune_players SET public_name=${body.enabled===true} WHERE id=${p.id} RETURNING *`;}
  else if(action!=='load')return NextResponse.json({error:'Unknown action'},{status:400});
  const data=await state(sql,p,ident.registered);
  const res=NextResponse.json({...data,reveal},{headers:{'Cache-Control':'no-store'}});
  if(ident.token)res.cookies.set(COOKIE,ident.token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',maxAge:60*60*24*30,path:'/'});
  if(ident.clear)res.cookies.delete(COOKIE);
  return res;
 }catch(e){console.error('Fortune API unavailable',e instanceof Error?e.name:'Error');return NextResponse.json({error:'The realm is temporarily unavailable. Please try again.'},{status:503});}
}
