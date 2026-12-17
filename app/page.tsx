'use client';
import {useEffect,useRef,useState} from 'react';
import {createAuthClient} from '@neon/auth/next';
import {SYMBOLS,TURNS,winTier} from '@/lib/rules.mjs';
import {RealmAudio} from '@/lib/audio';
import {FestivalEffects} from './festival-effects';
type SymbolId='moon'|'feather'|'orb'|'relic'|'crystal'|'seal';
type Tier='double'|'triple'|'ultra'|'rampage';
type Achievement={id:string;name:string;description:string;icon:string;goal:number;progress:number;unlocked:boolean};
type GameState={player:{name:string;registered:boolean;points:number;best:number;rounds:number;publicName:boolean};round:{id:string;turns:number;score:number;completed_at:string|null;bonus_turns:number};last:{grid:SymbolId[];points:number;match:string;turn:number;bonus_awarded:number}|null;artifacts:SymbolId[];achievements:Achievement[];leaderboard:{name:string;score:number;best:number;rank:number;isMe:boolean}[];nextSpinAt:string|null;serverNow:number;authAvailable:boolean;reveal?:{grid:SymbolId[];points:number;match:string}};
const tierTitles:Record<Tier,string>={double:'DOUBLE!',triple:'TRIPLE THUNDER!',ultra:'ULTRA STRIKE!',rampage:'RAMPAGE!'};
const tierSub:Record<Tier,string>={double:'2 SYMBOLS MATCHED',triple:'3 SYMBOLS MATCHED',ultra:'POWERFUL TRIPLE',rampage:'NYROS JACKPOT'};
const authClient=createAuthClient();
const initial:SymbolId[]=['moon','feather','orb','relic','crystal','seal','orb','moon','feather'];
const int=(n:number)=>new Intl.NumberFormat('en-US').format(n);
function Symbol({id}:{id:SymbolId}){return <span className={'artifact-icon sprite-'+id} aria-label={SYMBOLS.find(x=>x.id===id)?.name} role="img"><span>{SYMBOLS.find(x=>x.id===id)?.icon}</span></span>}
function Icon({name}:{name:string}){
 const paths:Record<string,React.ReactNode>={
 settings:<><path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"/><path d="m19.4 15 .1.1 2 1.5-2 3.4-2.4-1a8 8 0 0 1-2 .9l-.4 2.6h-4l-.4-2.6a8 8 0 0 1-2-.9l-2.4 1-2-3.4 2-1.5a8 8 0 0 1 0-2.2l-2-1.5 2-3.4 2.4 1a8 8 0 0 1 2-.9l.4-2.6h4l.4 2.6a8 8 0 0 1 2 .9l2.4-1 2 3.4-2 1.5a8 8 0 0 1 0 2.2Z"/></>,
 collection:<><path d="M5 4h11a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3V6a2 2 0 0 1 1-2Z"/><path d="M4 16h15M9 8h5M9 11h4"/></>,
 friends:<><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2.5 20v-2a6.5 6.5 0 0 1 13 0v2M16 14a5 5 0 0 1 5.5 5v1"/></>,
 profile:<><circle cx="12" cy="7.5" r="4"/><path d="M4.5 21v-2a7.5 7.5 0 0 1 15 0v2"/></>,
 close:<path d="m6 6 12 12M18 6 6 18"/>,
 sound:<><path d="M4 9v6h4l5 4V5L8 9H4ZM16 9c2 2 2 4 0 6M19 6c4 4 4 8 0 12"/></>,
 muted:<path d="M3 9v6h4l5 4V5L7 9H3ZM16 9l6 6m0-6-6 6"/>,
 copy:<><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></>,
 star:<path d="m12 2 2.7 6.9L22 10l-5.6 4.8L18 22l-6-4-6 4 1.6-7.2L2 10l7.3-1.1L12 2Z"/>
 };return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">{paths[name]||paths.star}</svg>
}
async function api(action:string,args:Record<string,unknown>={}):Promise<GameState>{
 const res=await fetch('/api/game',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({action,...args})});
 const body=await res.json();if(!res.ok)throw new Error(body.error||'Unable to connect');return body;
}
export default function Home(){
 const [game,setGame]=useState<GameState|null>(null);
 const [grid,setGrid]=useState<SymbolId[]>(initial);
 const [busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const [sheet,setSheet]=useState<'collection'|'rank'|'profile'|'settings'|'rules'|null>(null);
 const [sound,setSound]=useState(true),[music,setMusic]=useState(true),[motion,setMotion]=useState(true),[reveal,setReveal]=useState(false);
 const [name,setName]=useState(''),[mode,setMode]=useState<'signup'|'login'>('signup');
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[accountBusy,setAccountBusy]=useState(false),[info,setInfo]=useState('');
 const [tier,setTier]=useState<Tier|null>(null),[serial,setSerial]=useState(0),[newAwards,setNewAwards]=useState<string[]>([]);
 const [cooldownEnd,setCooldownEnd]=useState(0),[now,setNow]=useState(0),[collectionTab,setCollectionTab]=useState<'artifacts'|'achievements'>('achievements');
 const [volume,setVolume]=useState(.82),[announcer,setAnnouncer]=useState(true);
 const init=useRef(false),lock=useRef(false),audio=useRef<RealmAudio|null>(null),inter=useRef<ReturnType<typeof setInterval>|null>(null),dialog=useRef<HTMLDialogElement|null>(null);
 const audioEngine=()=>audio.current??(audio.current=new RealmAudio());
 function audioPrefs(enabled:boolean,ambient:boolean){setSound(enabled);setMusic(ambient);try{localStorage.setItem('fortune-sound',enabled?'yes':'no');localStorage.setItem('fortune-music',ambient?'yes':'no')}catch{}const a=audioEngine();a.configure(enabled,ambient);a.setVolume(volume);a.setAnnouncer(announcer);if(enabled){a.unlock();a.click()}}
 const apply=(data:GameState)=>{setGame(data);setGrid(data.last?.grid??initial);setName(data.player.name);const t=Date.now();setNow(t);setCooldownEnd(data.nextSpinAt? t+Math.max(0,new Date(data.nextSpinAt).getTime()-data.serverNow):0);};
 async function load(){setLoading(true);setError('');try{apply(await api('load'))}catch(e){setError((e as Error).message)}finally{setLoading(false)}}
 useEffect(()=>{if(init.current)return;init.current=true;try{const prefs=window.localStorage;const enabled=prefs.getItem('fortune-sound')!=='no',ambient=prefs.getItem('fortune-music')!=='no';setSound(enabled);setMusic(ambient);audioEngine().configure(enabled,ambient);const vol=Number(prefs.getItem('fortune-volume')??'.82');const speak=prefs.getItem('fortune-announcer')!=='no';setVolume(Number.isFinite(vol)?Math.max(0,Math.min(.92,vol)):.82);setAnnouncer(speak);audioEngine().setVolume(Number.isFinite(vol)?vol:.82);audioEngine().setAnnouncer(speak);setMotion(prefs.getItem('fortune-motion')!=='off'&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)}catch{}void load();},[]);
 useEffect(()=>{const onHidden=()=>{if(document.hidden)audio.current?.pause()};document.addEventListener('visibilitychange',onHidden);return()=>{document.removeEventListener('visibilitychange',onHidden);if(inter.current)clearInterval(inter.current);audio.current?.dispose();audio.current=null;}},[]);
 useEffect(()=>{const d=dialog.current;if(sheet&&d&&!d.open)d.showModal();if(!sheet&&d?.open)d.close();},[sheet]);
 useEffect(()=>{if(cooldownEnd<=now)return;const timer=setInterval(()=>setNow(Date.now()),100);return()=>clearInterval(timer)},[cooldownEnd,now>=cooldownEnd]);
 useEffect(()=>{if(!tier&&!newAwards.length)return;const timer=setTimeout(()=>{setTier(null);setNewAwards([])},tier==='rampage'?4200:tier==='ultra'?3300:2600);return()=>clearTimeout(timer)},[tier,serial,newAwards.length]);
 const remaining=Math.max(0,Math.ceil((cooldownEnd-now)/1000));
 const wait=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
 async function spin(){
  if(!game||lock.current||loading||remaining>0)return;
  const a=audioEngine();a.configure(sound,music);a.setVolume(volume);a.setAnnouncer(announcer);a.unlock();
  if(game.round.completed_at){a.click();await act('newRound');return;}
  lock.current=true;setBusy(true);setError('');setReveal(false);setTier(null);setNewAwards([]);a.startSpin();
  try{
   const resultPromise=api('spin',{roundId:game.round.id,requestId:crypto.randomUUID()});
   if(motion)inter.current=setInterval(()=>setGrid(Array.from({length:9},()=>SYMBOLS[Math.floor(Math.random()*6)].id as SymbolId)),75);
   const [data]=await Promise.all([resultPromise,wait(motion?730:0)]);
   if(inter.current){clearInterval(inter.current);inter.current=null;}a.stopSpin();
   const result=(data.reveal?.grid||data.last?.grid||initial) as SymbolId[];
   if(motion){for(let col=0;col<3;col++){setGrid(prev=>prev.map((x,i)=>i%3===col?result[i]:x));a.reelStop(col);await wait(130);}}
   if(!motion)a.reelStop(2);const unlocked=new Set(game.achievements.filter(x=>x.unlocked).map(x=>x.id));setNewAwards(data.achievements.filter(x=>x.unlocked&&!unlocked.has(x.id)).map(x=>x.name));apply(data);setReveal(true);if(data.last){const win=winTier(data.last.match,data.last.points) as Tier|null;setTier(win);setSerial(n=>n+1);a.result(data.last.match,!!data.round.completed_at,data.last.points);}
  }catch(e){setError((e as Error).message);try{apply(await api('load'))}catch{}}
  finally{a.stopSpin();if(inter.current)clearInterval(inter.current);inter.current=null;lock.current=false;setBusy(false);}
 }
 async function act(action:string,args:Record<string,unknown>={}){
  if(lock.current)return;lock.current=true;setBusy(true);setError('');setInfo('');
  try{apply(await api(action,args));if(action==='newRound'){setReveal(false);setTier(null);setNewAwards([]);}}
  catch(e){setError((e as Error).message)}finally{lock.current=false;setBusy(false)}
 }
 async function account(e:React.FormEvent){e.preventDefault();setAccountBusy(true);setInfo('');setError('');
  try{
   const response=mode==='signup'?await authClient.signUp.email({name:name.trim()||'Wanderer',email,password}):await authClient.signIn.email({email,password});
   if(response.error)throw new Error(response.error.message||'Authentication failed');
   const data=await api('load');apply(data);
   if(data.player.registered){setInfo('Your progress is saved to your account.');setPassword('');setEmail('')}
   else setInfo('Account created. Complete verification or sign in to save progress.');
  }catch(e){setError((e as Error).message)}finally{setAccountBusy(false)}
 }
 const show=(s:typeof sheet)=>{setError('');setInfo('');setSheet(s);};
 const completed=!!game?.round.completed_at;
 const totalTurns=TURNS+(game?.round.bonus_turns||0);
 const rank=game?.leaderboard.find(x=>x.isMe)?.rank;
 const activeTier=tier;
 const cooldownPct=Math.max(0,Math.min(100,(cooldownEnd-now)/5000*100));
 const matched=!!game?.last?.points;
 return <main className={'world '+(!motion?'reduced':'')} onClickCapture={e=>{const target=e.target instanceof Element?e.target.closest('button'):null;if(sound&&target&&!target.disabled&&!target.matches('.spin-button,[data-audio-toggle]')){const a=audioEngine();a.configure(sound,music);a.setVolume(volume);a.setAnnouncer(announcer);a.unlock();a.click()}}}>
  <div className="veil"/><div className="festival-lights" aria-hidden="true"/>
  <section className={'game festival-game '+(activeTier?'celebrating tier-'+activeTier:'')} aria-label="Fortune Realm arcade">
   <div className="idle-confetti" aria-hidden="true">{Array.from({length:14},(_,i)=><i key={i} style={{left:(7+i*17)%100+'%',animationDelay:-i*1.13+'s',background:['#ffcb48','#ff6487','#60dbea','#ff8d37'][i%4]}}/>)}</div>
   <header className="topline">
    <div className="points"><span className="star-token">✦</span><span><small>FESTIVAL POINTS</small><strong>{int(game?.player.points||0)}</strong></span></div>
    <div style={{display:'flex',gap:8,alignItems:'center'}}><button className="icon-button" data-audio-toggle aria-label={sound?'Mute sound':'Unmute sound'} aria-pressed={sound} title={sound?'Mute sound':'Unmute sound'} onClick={()=>audioPrefs(!sound,music)}><Icon name={sound?'sound':'muted'}/></button><button className="icon-button" aria-label="Settings" onClick={()=>show('settings')}><Icon name="settings"/></button></div>
   </header>
   <div className="brand"><div className="brand-kicker">✦ &nbsp; N Y R O S &nbsp; ✦</div><h1>Fortune <em>Realm</em></h1><div className="realm-name"><i/> NYROS FESTIVAL <i/></div></div>
   <div className="scene">
    <div className="festival-marquee" aria-hidden="true">{Array.from({length:13},(_,i)=><i key={i}/>)}</div>
    <div className={'machine '+(busy?'spinning':'')+(reveal&&matched?' rewarded':'')}>
     <div className="arch"><div className="crest">✧</div><span className="machine-title">{completed?'ROUND COMPLETE':'★ FESTIVAL REELS ★'}</span></div>
     <div className="reels" aria-label="Three reel game"><div className="payline-marker left" aria-hidden="true">▶</div><div className="payline-marker right" aria-hidden="true">◀</div>
      {grid.map((s,i)=><div key={i} className={'tile '+(i>=3&&i<6?'payline':'')+(reveal&&matched&&i>=3&&i<6&&(game?.last?.match==='triple'||grid.slice(3,6).filter(x=>x===s).length>1)?'matching':'')}><Symbol id={s}/></div>)}
     </div>
     <div className="result" aria-live="polite">{busy?'Rolling…':completed?int(game?.round.score||0)+' POINTS THIS ROUND':loading?'Entering the realm…':game?.last?(game.last.points>0?'✦  +'+int(game.last.points)+' POINTS':'No match'):'Match the center row'}</div>
    </div>
    <div className="nyros-line">{busy?'Reels in motion…':completed?'Round complete!':reveal&&game?.last?.bonus_awarded?'🎟 +1 BONUS TURN':game?.last?.points?'Nice match!':game?.last?.match==='none'?'No match':'Match the middle row'}</div>
   </div>
   <div className="round-bar"><span className="round-label">TURNS</span><div className="segments">{Array.from({length:totalTurns},(_,i)=><i key={i} className={i<(game?.round.turns||0)?'used':''}/>)}</div><span className="round-count">{game?.round.turns||0}/{totalTurns}</span></div>
   <div className="action-zone">
    <div className={'mascot '+(reveal&&matched?'perked':'')+(busy?'watching':'')} role="img" aria-label="Nyros, the charcoal cat guardian"/>
    {loading?<div className="status" role="status">Opening the realm…</div>:null}
    {error&&!sheet?<div role="alert" className="status error">{error} <button className="small-link" onClick={load}>Retry</button></div>:null}
    <button className={'spin-button '+(busy?'locked':'')+(remaining>0?' cooldown':'')} disabled={busy||loading||!game||remaining>0} onClick={spin}><span>{busy?'ROLLING':remaining>0?remaining+'s':completed?'NEW ROUND':'SPIN'}</span><small>{remaining>0?'COOLDOWN':completed?'PLAY A FRESH ROUND':'FREE TURN'}</small>{remaining>0?<i className="cooldown-meter" style={{width:cooldownPct+'%'}}/>:null}</button>
    <div className="rank-pill" role="status"><span>🏆</span><small>RANK</small><strong>{rank?'#'+rank:'—'}</strong></div>
   </div>
   {completed&&game&&!game.player.registered?<button className="save-link" onClick={()=>show('profile')}>Save your progress</button>:null}
   <nav className="bottom-nav" aria-label="Game navigation">
    {(['collection','rank','profile'] as const).map(x=><button key={x} onClick={()=>show(x)}><Icon name={x==='rank'?'star':x}/><span>{x==='collection'?'Awards':x==='rank'?'Rank':'Profile'}</span></button>)}
   </nav>
   <FestivalEffects tier={activeTier} serial={serial} motion={motion}/>
   {activeTier?<div className={'win-banner '+activeTier} role="status" aria-live="polite"><div className="banner-rays"/><div className="banner-stars" aria-hidden="true">✦ ✧ ✦</div><strong>{tierTitles[activeTier]}</strong><span>{tierSub[activeTier]}</span><b>+{int(game?.last?.points||0)} POINTS</b>{game?.last?.bonus_awarded?<em>+1 FREE BONUS TURN</em>:null}</div>:null}
   {newAwards.length>0?<div className="achievement-toast" role="status"><span>🏆</span><div><strong>Achievement unlocked</strong><small>{newAwards.join(' · ')}</small></div></div>:null}
   <footer>Free arcade game · No real-money wagers <button onClick={()=>show('rules')}>Rules</button></footer>
  </section>
  <dialog ref={dialog} onCancel={e=>{e.preventDefault();show(null)}} onClick={e=>{if(e.target===dialog.current)show(null)}} className="sheet">
   <div className="sheet-content">
    <div className="sheet-head"><h2>{sheet==='collection'?'Your Awards':sheet==='rank'?'Global Ranking':sheet==='profile'?'Your Profile':sheet==='settings'?'Settings':'How to play'}</h2><button className="icon-button" aria-label="Close" onClick={()=>show(null)}><Icon name="close"/></button></div>
    {error?<div className="notice error" role="alert">{error}</div>:null}{info?<div className="notice" role="status">{info}</div>:null}
    {sheet==='collection'?<><div className="tabs"><button className={collectionTab==='achievements'?'selected':''} onClick={()=>setCollectionTab('achievements')}>Achievements</button><button className={collectionTab==='artifacts'?'selected':''} onClick={()=>setCollectionTab('artifacts')}>Collection</button></div>{collectionTab==='achievements'?<><p className="muted award-summary">{game?.achievements.filter(a=>a.unlocked).length||0} of {game?.achievements.length||8} unlocked</p><div className="achievement-list">{game?.achievements.map(a=><div className={'achievement-item '+(a.unlocked?'unlocked':'')} key={a.id}><span className="achievement-icon">{a.icon}</span><div><strong>{a.name}</strong><small>{a.description}</small><div className="achievement-progress"><i style={{width:(100*a.progress/a.goal)+'%'}}/></div></div><span>{a.unlocked?'✓':int(a.progress)+'/'+int(a.goal)}</span></div>)}</div></>:<><p className="muted award-summary">Match three symbols to discover a collectible. {game?.artifacts.length||0} of 6 discovered.</p><div className="collection-grid">{SYMBOLS.map(s=>{const has=game?.artifacts.includes(s.id as SymbolId);return <div key={s.id} className={'collect-item '+(has?'':'unknown')}><Symbol id={s.id as SymbolId}/><strong>{s.name}</strong><small>{has?'Discovered':'Locked'}</small></div>})}</div></>}</>:null}
    {sheet==='rank'?<><p className="muted">All players ranked by total festival points. Display names are private unless shared in Profile.</p><div className="rank-me"><span>YOUR RANK</span><strong>{rank?'#'+rank:'Unranked'}</strong><span>{int(game?.player.points||0)} pts</span></div><div className="board rank-board"><div className="board-row rank-header"><span>Rank</span><span>Player</span><span>Points</span></div>{game?.leaderboard.length?game.leaderboard.map((p,i)=><div className={'board-row '+(p.isMe?'is-me':'')+(p.rank<=3?' podium':'')} key={i}><span>{p.rank===1?'🥇':p.rank===2?'🥈':p.rank===3?'🥉':'#'+p.rank}</span><span>{p.isMe?'You':p.name}</span><strong>{int(p.score)}</strong></div>):<p className="muted">No scores yet.</p>}</div><button className="secondary full" onClick={()=>act('load')} disabled={busy}>Refresh ranking</button></>:null}
    {sheet==='profile'?<><div className="profile-stats"><div><small>Points</small><strong>{int(game?.player.points||0)}</strong></div><div><small>Best round</small><strong>{int(game?.player.best||0)}</strong></div><div><small>Rounds</small><strong>{game?.player.rounds||0}</strong></div></div><form onSubmit={e=>{e.preventDefault();void act('rename',{name})}}><label htmlFor="display-name">Display name</label><div className="inline-form"><input id="display-name" value={name} maxLength={24} onChange={e=>setName(e.target.value)}/><button className="secondary" disabled={busy}>Save</button></div></form><div className="setting"><span><strong>Share display name on rankings</strong><small>Off shows an anonymous festival alias.</small></span><input type="checkbox" role="switch" aria-label="Share display name" checked={!!game?.player.publicName} onChange={e=>act('publicName',{enabled:e.target.checked})} disabled={busy}/></div>{game?.player.registered?<><p className="notice">Account linked. Your progress is saved.</p><button className="secondary full" onClick={async()=>{setAccountBusy(true);try{await authClient.signOut();await load()}catch{setError('Unable to sign out.')}finally{setAccountBusy(false)}}} disabled={accountBusy}>Sign out</button></>:<><div className="section-divider"/><h3>Save across devices</h3><p className="muted">Guests can play without an account. Register to keep your discoveries and scores.</p>{game?.authAvailable?<><div className="tabs"><button className={mode==='signup'?'selected':''} onClick={()=>setMode('signup')}>Register</button><button className={mode==='login'?'selected':''} onClick={()=>setMode('login')}>Sign in</button></div><form onSubmit={account}><label htmlFor="email">Email address</label><input id="email" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/><label htmlFor="password">Password</label><input id="password" type="password" autoComplete={mode==='signup'?'new-password':'current-password'} required minLength={mode==='signup'?10:1} value={password} onChange={e=>setPassword(e.target.value)}/><button className="primary" disabled={accountBusy}>{accountBusy?'Saving…':mode==='signup'?'Create account':'Sign in & save'}</button></form></>:<p className="notice">Account registration is being configured. Your guest progress is saved on this device for now.</p>}</>}</>:null}
    {sheet==='settings'?<><div className="setting"><span><strong>Game audio</strong><small>Reels, buttons and score sounds</small></span><input type="checkbox" role="switch" aria-label="Game audio" checked={sound} onChange={e=>audioPrefs(e.target.checked,music)}/></div><div className="setting"><span><strong>Realm ambience</strong><small>Optional festival background music</small></span><input type="checkbox" role="switch" aria-label="Realm ambience" checked={music} onChange={e=>audioPrefs(e.target.checked?true:sound,e.target.checked)}/></div><div className="setting"><span><strong>Announcer</strong><small>Spoken celebration names (device voice)</small></span><input type="checkbox" role="switch" aria-label="Announcer" checked={announcer} onChange={e=>{setAnnouncer(e.target.checked);audioEngine().setAnnouncer(e.target.checked);try{localStorage.setItem('fortune-announcer',e.target.checked?'yes':'no')}catch{}}}/></div><div className="volume-setting"><label htmlFor="audio-volume">Volume · {Math.round(volume*100)}%</label><input id="audio-volume" type="range" min="0" max=".92" step=".02" value={volume} onChange={e=>{const v=Number(e.target.value);setVolume(v);audioEngine().setVolume(v);try{localStorage.setItem('fortune-volume',String(v))}catch{}}}/></div><div className="setting"><span><strong>Animations</strong><small>Reel movement and visual effects</small></span><input type="checkbox" role="switch" checked={motion} onChange={e=>{setMotion(e.target.checked);localStorage.setItem('fortune-motion',e.target.checked?'on':'off')}}/></div><button className="secondary full" onClick={()=>show('rules')}>View game rules and odds</button></>:null}
    {sheet==='rules'?<><p>Every round starts with ten free turns. Match three to earn one bonus turn (maximum two per round). Wait five seconds between turns. Only the center row counts; points are never spent or wagered.</p><div className="odds"><div><strong>55.56%</strong><span>No match · 0 points</span></div><div><strong>41.67%</strong><span>Exactly two match · 25 points</span></div><div><strong>2.78%</strong><span>Three match · collectible + bonus if available</span></div></div><div className="tier-key"><b>DOUBLE</b><span>Two matching symbols · 25 points</span><b>TRIPLE THUNDER</b><span>100–300 points</span><b>ULTRA STRIKE</b><span>500–750 points</span><b>RAMPAGE / JACKPOT</b><span>Three Nyros seals · 1,000 points</span></div><p className="muted">Each of the six symbols is equally likely at each reel. Any particular three-match has probability 1 in 216. Outcomes are drawn on the server.</p><div className="rules-list">{SYMBOLS.map(s=><div key={s.id}><Symbol id={s.id as SymbolId}/><span>{s.name}</span><strong>{int(s.score)}</strong></div>)}</div><p className="muted">Points have no monetary value and cannot be traded, sold, or redeemed. No purchases or cashout.</p></>:null}
   </div>
  </dialog>
 </main>
}
