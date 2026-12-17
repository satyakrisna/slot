'use client';
import {useRef,useState,type ReactNode} from 'react';
import {REALM_COSMETICS,realmAt} from '@/lib/realm.mjs';
import {SYMBOLS} from '@/lib/rules.mjs';
import {Symbol,type SymbolId} from './reels';
export type Achievement={id:string;name:string;description:string;icon:string;goal:number;progress:number;unlocked:boolean;unlockedAt?:string|null};
export type Profile={id:string;name:string;publicName:boolean;points:number;best:number;rounds:number;avatar:string;photo:string|null;publicPhoto:boolean;frame:string;background:string;featured:string[];achievementCount:number;achievements:Achievement[]};
export type ProfileEdit=Pick<Profile,'name'|'publicName'|'avatar'|'photo'|'publicPhoto'|'frame'|'background'|'featured'>;
type Cosmetic={id:string;label:string;goal:number;award?:string;requirement?:string};
const realmItems:Cosmetic[]=REALM_COSMETICS.map(x=>({...x,goal:0}));
const frames:Cosmetic[]=[{id:'classic',label:'Festival',goal:0},{id:'ember',label:'Ember',goal:2},{id:'gold',label:'Sunburst',goal:4},{id:'thunder',label:'Lightning',goal:6},{id:'celestial',label:'Celestial',goal:8},{id:'mythic',label:'Mythic',goal:10},{id:'legend',label:'Legend',goal:14},...realmItems,{id:'billionaire',label:'Billionaire',goal:0,award:'billion',requirement:'1B lifetime pts'}];
const backgrounds:Cosmetic[]=[{id:'festival',label:'Festival',goal:0},{id:'twilight',label:'Twilight',goal:2},{id:'royal',label:'Istana Langit',goal:4},{id:'storm',label:'Thunder',goal:6},{id:'celestial',label:'Celestial',goal:8},{id:'mythic',label:'Mythic Garden',goal:10},{id:'legend',label:'Legend Palace',goal:14},...realmItems,{id:'billionaire',label:'Golden Fortress',goal:0,award:'billion',requirement:'1B lifetime pts'}];
const avs:Cosmetic[]=[{id:'nyros',label:'Nyros',goal:0},{id:'god-sty',label:'God STY',goal:0},...SYMBOLS.map(s=>({id:s.id,label:s.name,goal:0})),{id:'lantern',label:'Lantern Nyros',goal:0,award:'streak-3',requirement:'3-win streak'},{id:'storm',label:'Storm Nyros',goal:0,award:'ultra',requirement:'Ultra Kill'},{id:'sultan',label:'Sultan Nyros',goal:0,award:'million',requirement:'1M lifetime pts'},...realmItems,{id:'billionaire',label:'Billionaire',goal:0,award:'billion',requirement:'1B lifetime pts'}];
const fmt=(n:number)=>new Intl.NumberFormat('en-US').format(n);
const canUse=(p:Profile,c:Cosmetic)=>p.achievementCount>=c.goal&&(!c.award||p.achievements.some(a=>a.id===c.award&&a.unlocked));
const requirement=(c:Cosmetic)=>c.requirement||c.goal+' awards';
function tier(p:Profile){return frames.filter(c=>canUse(p,c)).at(-1)||frames[0]}
const gloryLevel=(n:number)=>n>=36?7:n>=28?6:n>=18?5:n>=10?4:Math.min(3,Math.floor(n/2));
export function Avatar({avatar='nyros',photo,frame='classic',size='regular',count=0}:{avatar?:string;photo?:string|null;frame?:string;size?:'regular'|'small'|'large';count?:number}){
 const realmAvatar=REALM_COSMETICS.find(c=>c.id===avatar);
 return <div className={'player-avatar shaped-avatar frame-'+frame+' avatar-'+size+' glory-'+gloryLevel(count)}><div className="avatar-core">{avatar==='photo'&&photo?<img src={photo} alt="Player avatar"/>:avatar==='nyros'||avatar==='god-sty'?<img src={'/art/'+avatar+'.webp'} alt={avatar==='nyros'?'Nyros':'God STY'}/>:realmAvatar?<div className={'realm-portrait profile-bg-'+avatar}><img src="/art/nyros.webp" alt={realmAvatar.label+' Nyros'}/><i>{realmAvatar.emblem}</i></div>:['lantern','storm','sultan','billionaire'].includes(avatar)?<img src={'/art/avatar-'+avatar+'.webp'} alt={avatar+' Nyros'}/>:SYMBOLS.some(s=>s.id===avatar)?<Symbol id={avatar as SymbolId}/>:<img src="/art/nyros.webp" alt="Nyros"/>}</div><div className="frame-jewel" aria-hidden="true">✦</div></div>
}
const dateLabel=(stamp:string|null|undefined)=>{if(!stamp)return '';const d=new Date(stamp);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',year:'numeric'}).format(d):''};
export function ProfileCard({profile,rank,actions}:{profile:Profile;rank?:number;actions?:ReactNode}){
 const glory=tier(profile);
 const realm=realmAt(profile.points);
 const [allAwards,setAllAwards]=useState(false);
 const unlocked=profile.achievements.filter(a=>a.unlocked);
 const featured=profile.featured.map(id=>unlocked.find(a=>a.id===id)).filter(Boolean) as Achievement[];
 const recent=[...unlocked].sort((a,b)=>(b.unlockedAt||'').localeCompare(a.unlockedAt||'')).slice(0,3);
 return <><section className={'player-card profile-bg-'+profile.background+' glory-'+(glory.id==='billionaire'?7:gloryLevel(profile.achievementCount))}>
  <div className="profile-sparks" aria-hidden="true"><i>✦</i><i>✧</i><i>✦</i><i>✧</i></div>
  <div className="profile-title-badge">✦ {realm.title.toUpperCase()} ✦</div>
  <Avatar avatar={profile.avatar} photo={profile.photo} frame={profile.frame} size="large" count={profile.achievementCount}/>
  <h3>{profile.name}</h3><span className="profile-rank-tag">{rank?'#'+rank+' · ':''}{profile.achievementCount} / {profile.achievements.length||46} awards</span>
  <div className="profile-glory-meter"><i style={{width:Math.min(100,100*profile.achievementCount/(profile.achievements.length||46))+'%'}}/></div>
  <div className="player-card-stats"><div><strong>{fmt(profile.points)}</strong><small>Lifetime points</small></div><div><strong>{fmt(profile.best)}</strong><small>Best round</small></div><div><strong>{fmt(profile.rounds)}</strong><small>Rounds</small></div></div>
  {featured.length>0?<div className="featured-badges">{featured.map(a=><div key={a.id}><span>{a.icon}</span><small>{a.name}</small></div>)}</div>:null}
 </section>
 {actions}
 <div className="profile-section"><h3>Recent achievements</h3>{recent.length?recent.map(a=><div className="profile-recent" key={a.id}><span>{a.icon}</span><div><strong>{a.name}</strong><small>{dateLabel(a.unlockedAt)||'Unlocked'}</small></div><b>✓</b></div>):<p className="muted">No achievements yet.</p>}</div>
 <div className="profile-section"><h3>Achievements</h3><button className="secondary full" onClick={()=>setAllAwards(v=>!v)}>{allAwards?'Show unlocked':'Show all ('+profile.achievements.length+')'}</button><div className="profile-badge-grid">{(allAwards?profile.achievements:unlocked).map(a=><div className={a.unlocked?'earned':'locked'} key={a.id} title={a.description}><span>{a.icon}</span><strong>{a.name}</strong><small>{a.unlocked?'Unlocked':'Locked'}</small></div>)}</div></div></>
}
async function compressPhoto(file:File):Promise<string>{
 if(!file.type.startsWith('image/')||file.size>20*1024*1024)throw Error('Choose a photo under 20 MB.');
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=url;await image.decode();const size=256,c=document.createElement('canvas');c.width=c.height=size;const ctx=c.getContext('2d');if(!ctx)throw Error('Photo unavailable');
  const crop=Math.min(image.naturalWidth,image.naturalHeight);ctx.drawImage(image,(image.naturalWidth-crop)/2,(image.naturalHeight-crop)/2,crop,crop,0,0,size,size);
  for(const quality of [.88,.76,.62,.48]){const result=c.toDataURL('image/jpeg',quality);if(result.length<80000)return result;}
  throw Error('Could not compress photo. Try another image.');
 }finally{URL.revokeObjectURL(url)}
}
export function ProfileEditor({profile,onSave,busy,onError}:{profile:Profile;onSave:(draft:ProfileEdit)=>Promise<void>;busy:boolean;onError:(message:string)=>void}){
 const [editing,setEditing]=useState(false);
 const [cosmeticTab,setCosmeticTab]=useState<'avatar'|'frame'|'background'>('avatar');
 const [draft,setDraft]=useState<ProfileEdit>(profile);
 const [converting,setConverting]=useState(false);
 const gallery=useRef<HTMLInputElement>(null),camera=useRef<HTMLInputElement>(null);
 const update=<K extends keyof ProfileEdit>(key:K,v:ProfileEdit[K])=>setDraft(d=>({...d,[key]:v}));
 const loadPhoto=async(file?:File)=>{if(!file)return;setConverting(true);try{const p=await compressPhoto(file);setDraft(d=>({...d,avatar:'photo',photo:p,publicPhoto:true}));}catch(e){onError((e as Error).message)}finally{setConverting(false);if(gallery.current)gallery.current.value='';if(camera.current)camera.current.value=''}};
 const open=()=>{setDraft({name:profile.name,publicName:profile.publicName,avatar:profile.avatar,photo:profile.photo,publicPhoto:profile.publicPhoto,frame:profile.frame,background:profile.background,featured:[...profile.featured]});setEditing(true)};
 if(!editing)return <button className="primary full" onClick={open}>Customize profile ✨</button>;
 const count=profile.achievementCount;
 return <div className="profile-editor"><h3>Customize profile</h3><div className={'profile-preview profile-bg-'+draft.background}><Avatar avatar={draft.avatar} photo={draft.photo} frame={draft.frame} count={count}/><strong>{draft.name||'Festival player'}</strong></div>
 <label htmlFor="profile-name">Display name</label><input id="profile-name" maxLength={24} value={draft.name} onChange={e=>update('name',e.target.value)}/>
 <div className="setting"><span><strong>Public display name</strong><small>Off shows an anonymous festival alias.</small></span><input type="checkbox" role="switch" checked={draft.publicName} aria-label="Public display name" onChange={e=>update('publicName',e.target.checked)}/></div>
 <div className="tabs cosmetic-tabs">{(['avatar','frame','background'] as const).map(t=><button key={t} className={cosmeticTab===t?'selected':''} onClick={()=>setCosmeticTab(t)}>{t==='avatar'?'Avatars':t==='frame'?'Frames':'Backgrounds'}</button>)}</div>{cosmeticTab==='avatar'?<><div className="avatar-options">{avs.map(a=><button key={a.id} title={a.label} aria-label={a.label} className={draft.avatar===a.id?'picked':''} disabled={!canUse(profile,a)} onClick={()=>update('avatar',a.id)}><Avatar avatar={a.id} size="small"/><small>{a.label}</small>{!canUse(profile,a)?<small>🔒 {requirement(a)}</small>:null}</button>)}{draft.photo?<button className={draft.avatar==='photo'?'picked':''} onClick={()=>update('avatar','photo')}><Avatar avatar="photo" photo={draft.photo} size="small"/><small>Your photo</small></button>:null}</div>
 <small className="muted">Your profile avatar appears on the leaderboard.</small><div className="photo-actions"><button className="secondary" disabled={converting} onClick={()=>gallery.current?.click()}>🖼 Gallery</button><button className="secondary" disabled={converting} onClick={()=>camera.current?.click()}>📷 Camera</button></div><input ref={gallery} type="file" accept="image/*" hidden onChange={e=>void loadPhoto(e.target.files?.[0])}/><input ref={camera} type="file" accept="image/*" capture="user" hidden onChange={e=>void loadPhoto(e.target.files?.[0])}/>
 {draft.photo?<><button className="secondary full" onClick={()=>setDraft(d=>({...d,photo:null,publicPhoto:false,avatar:d.avatar==='photo'?'nyros':d.avatar}))}>Remove custom photo</button></>:null}
 </>:null}{cosmeticTab==='frame'?<><div className="cosmetic-options">{frames.map(f=><button key={f.id} className={draft.frame===f.id?'picked':''} disabled={!canUse(profile,f)} onClick={()=>update('frame',f.id)}><Avatar avatar="nyros" size="small" frame={f.id}/><small>{f.label}</small>{!canUse(profile,f)?<small>🔒 {requirement(f)}</small>:null}</button>)}</div>
 </>:null}{cosmeticTab==='background'?<><div className="cosmetic-options">{backgrounds.map(b=><button key={b.id} disabled={!canUse(profile,b)} className={draft.background===b.id?'picked':''} onClick={()=>update('background',b.id)}><span className={'background-swatch profile-bg-'+b.id}/><small>{b.label}</small>{!canUse(profile,b)?<small>🔒 {requirement(b)}</small>:null}</button>)}</div>
 </>:null}<h4>Featured achievements <small>{draft.featured.length}/3</small></h4><div className="feature-options">{profile.achievements.filter(a=>a.unlocked).map(a=><button key={a.id} className={draft.featured.includes(a.id)?'picked':''} disabled={draft.featured.length>=3&&!draft.featured.includes(a.id)} onClick={()=>update('featured',draft.featured.includes(a.id)?draft.featured.filter(id=>id!==a.id):[...draft.featured,a.id])}>{a.icon} {a.name}</button>)}</div>{count===0?<p className="muted">Unlock an achievement to display it here.</p>:null}
 <div className="photo-actions"><button className="secondary" disabled={busy} onClick={()=>setEditing(false)}>Cancel</button><button className="primary" disabled={busy||converting} onClick={async()=>{try{await onSave({...draft,publicPhoto:draft.avatar==='photo'&&!!draft.photo});setEditing(false)}catch{}}}>{converting?'Preparing photo…':busy?'Saving…':'Save profile'}</button></div></div>
}
