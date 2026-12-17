import {neon} from '@neondatabase/serverless';
import {NextRequest,NextResponse} from 'next/server';
export const runtime='nodejs';
export async function GET(req:NextRequest){
 const id=req.nextUrl.searchParams.get('id'),version=req.nextUrl.searchParams.get('v');
 if(!id||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)||!version||!/^[a-f0-9]{32}$/.test(version)||!process.env.DATABASE_URL)return new NextResponse(null,{status:404});
 try{
  const sql=neon(process.env.DATABASE_URL);
  const [row]=await sql`SELECT profile_photo FROM fortune_players WHERE id=${id}::uuid AND public_photo AND profile_avatar='photo' AND md5(profile_photo)=${version} AND (auth_subject IS NOT NULL OR guest_expires>now())`;
  const match=typeof row?.profile_photo==='string'?/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(row.profile_photo):null;
  if(!match)return new NextResponse(null,{status:404,headers:{'Cache-Control':'no-store'}});
  return new NextResponse(new Uint8Array(Buffer.from(match[2],'base64')),{headers:{'Content-Type':match[1],'Cache-Control':'public, max-age=60','X-Content-Type-Options':'nosniff'}});
 }catch{return new NextResponse(null,{status:503,headers:{'Cache-Control':'no-store'}})}
}
