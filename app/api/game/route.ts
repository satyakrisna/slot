import {neon} from '@neondatabase/serverless';
import {randomBytes,createHash,randomInt} from 'node:crypto';
import {NextRequest,NextResponse} from 'next/server';
import {authConfigured,getAuth} from '@/lib/auth';
import {SYMBOLS} from '@/lib/rules.mjs';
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
 const [r]=await sql`SELECT id,turns,score,completed_at,room_id FROM fortune_rounds WHERE player_id=${player} ORDER BY (completed_at IS NULL) DESC,created_at DESC LIMIT 1`;
 return r;
}
async function createRound(sql:ReturnType<typeof database>,p:Row){
 await sql`INSERT INTO fortune_rounds(player_id,room_id) VALUES(${p.id},${p.room_id}) ON CONFLICT(player_id) WHERE completed_at IS NULL DO NOTHING`;
 return latest(sql,p.id);
}
async function state(sql:ReturnType<typeof database>,p:Row,registered:boolean){
 let round=await latest(sql,p.id);if(!round)round=await createRound(sql,p);
 const [last]=round?await sql`SELECT grid,points,match,turn FROM fortune_spins WHERE round_id=${round.id} ORDER BY turn DESC LIMIT 1`:[];
 const [summary]=await sql`SELECT COALESCE(SUM(score),0)::integer AS points,COALESCE(MAX(score) FILTER(WHERE turns=10),0)::integer AS best,COUNT(*) FILTER(WHERE turns=10)::integer AS rounds FROM fortune_rounds WHERE player_id=${p.id}`;
 const artifacts=await sql`SELECT symbol FROM fortune_artifacts WHERE player_id=${p.id}`;
 const [room]=p.room_id?await sql`SELECT r.id,r.code FROM fortune_rooms r JOIN fortune_room_members m ON m.room_id=r.id WHERE r.id=${p.room_id} AND m.player_id=${p.id}`:[];
 const leaderboard=room?await sql`SELECT m.player_id AS id,p.name,p.auth_subject IS NULL AS guest,COALESCE(MAX(r.score) FILTER (WHERE r.turns=10),0)::integer AS score,COUNT(r.id) FILTER(WHERE r.turns=10)::integer AS rounds FROM fortune_room_members m JOIN fortune_players p ON p.id=m.player_id LEFT JOIN fortune_rounds r ON r.room_id=m.room_id AND r.player_id=m.player_id AND r.completed_at IS NOT NULL WHERE m.room_id=${room.id} GROUP BY m.player_id,p.name,p.auth_subject ORDER BY score DESC,p.name LIMIT 40`:[];
 return {player:{name:p.name,registered,points:summary.points,best:summary.best,rounds:summary.rounds},round,last:last||null,artifacts:artifacts.map(x=>x.symbol),room:room||null,leaderboard:leaderboard.map(x=>({name:x.name,score:x.score,rounds:x.rounds,isMe:x.id===p.id})),authAvailable:authConfigured()};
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
   try{[reveal]=await sql`SELECT * FROM fortune_spin(${p.id}::uuid,${body.roundId}::uuid,${body.requestId}::uuid,${grid}::text[])`;}
   catch(e){console.warn('Spin rejected');return NextResponse.json({error:'Round has changed. Refresh to resume.'},{status:409});}
  }else if(action==='newRound'){await createRound(sql,p);}
  else if(action==='rename'){[p]=await sql`UPDATE fortune_players SET name=${cleanName(body.name)} WHERE id=${p.id} RETURNING *`;}
  else if(action==='createRoom'||action==='joinRoom'||action==='leaveRoom'){
   const active=await latest(sql,p.id);
   if(active&&!active.completed_at&&active.turns>0)return NextResponse.json({error:'Finish this round before changing rooms.'},{status:409});
   let room:Row|null=null;
   if(action==='createRoom'){
    const code=randomBytes(5).toString('hex').slice(0,8).toUpperCase();
    [room]=await sql`INSERT INTO fortune_rooms(code,host_id) VALUES(${code},${p.id}) RETURNING *`;
   }else if(action==='joinRoom'){
    const code=String(body.code||'').trim().toUpperCase();if(!/^[0-9A-F]{8}$/.test(code))return NextResponse.json({error:'Enter an 8-character room code.'},{status:400});
    [room]=await sql`SELECT id,code FROM fortune_rooms WHERE code=${code}`;
    if(!room)return NextResponse.json({error:'Room not found.'},{status:404});
   }
   if(room)await sql`INSERT INTO fortune_room_members(room_id,player_id) VALUES(${room.id},${p.id}) ON CONFLICT DO NOTHING`;
   [p]=await sql`UPDATE fortune_players SET room_id=${room?.id||null} WHERE id=${p.id} RETURNING *`;
   if(active&&!active.completed_at&&active.turns===0)await sql`UPDATE fortune_rounds SET room_id=${p.room_id} WHERE id=${active.id} AND turns=0`;
  }else if(action!=='load')return NextResponse.json({error:'Unknown action'},{status:400});
  const data=await state(sql,p,ident.registered);
  const res=NextResponse.json({...data,reveal},{headers:{'Cache-Control':'no-store'}});
  if(ident.token)res.cookies.set(COOKIE,ident.token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',maxAge:60*60*24*30,path:'/'});
  if(ident.clear)res.cookies.delete(COOKIE);
  return res;
 }catch(e){console.error('Fortune API unavailable',e instanceof Error?e.name:'Error');return NextResponse.json({error:'The realm is temporarily unavailable. Please try again.'},{status:503});}
}
