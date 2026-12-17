'use client';
import {useEffect,useRef,useState} from 'react';
import {createAuthClient} from '@neon/auth/next';
import {SYMBOLS,TURNS} from '@/lib/rules.mjs';
import {RealmAudio} from '@/lib/audio';
type SymbolId='moon'|'feather'|'orb'|'relic'|'crystal'|'seal';
type GameState={player:{name:string;registered:boolean;points:number;best:number;rounds:number};round:{id:string;turns:number;score:number;completed_at:string|null;room_id:string|null};last:{grid:SymbolId[];points:number;match:string;turn:number}|null;artifacts:SymbolId[];room:{id:string;code:string}|null;leaderboard:{name:string;score:number;rounds:number;isMe:boolean}[];authAvailable:boolean;reveal?:{grid:SymbolId[];points:number;match:string}};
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
 const [sheet,setSheet]=useState<'collection'|'friends'|'profile'|'settings'|'rules'|null>(null);
 const [sound,setSound]=useState(true),[music,setMusic]=useState(false),[motion,setMotion]=useState(true),[reveal,setReveal]=useState(false);
 const [name,setName]=useState(''),[roomCode,setRoomCode]=useState(''),[mode,setMode]=useState<'signup'|'login'>('signup');
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[accountBusy,setAccountBusy]=useState(false),[info,setInfo]=useState('');
 const init=useRef(false),lock=useRef(false),audio=useRef<RealmAudio|null>(null),inter=useRef<ReturnType<typeof setInterval>|null>(null),dialog=useRef<HTMLDialogElement|null>(null);
 const audioEngine=()=>audio.current??(audio.current=new RealmAudio());
 function audioPrefs(enabled:boolean,ambient:boolean){setSound(enabled);setMusic(ambient);try{localStorage.setItem('fortune-sound',enabled?'yes':'no');localStorage.setItem('fortune-music',ambient?'yes':'no')}catch{}const a=audioEngine();a.configure(enabled,ambient);if(enabled){a.unlock();a.click()}}
 const apply=(data:GameState)=>{setGame(data);setGrid(data.last?.grid??initial);setName(data.player.name);};
 async function load(){setLoading(true);setError('');try{apply(await api('load'))}catch(e){setError((e as Error).message)}finally{setLoading(false)}}
 useEffect(()=>{if(init.current)return;init.current=true;try{const prefs=window.localStorage;const enabled=prefs.getItem('fortune-sound')!=='no',ambient=prefs.getItem('fortune-music')==='yes';setSound(enabled);setMusic(ambient);audioEngine().configure(enabled,ambient);setMotion(prefs.getItem('fortune-motion')!=='off'&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)}catch{}void load();},[]);
 useEffect(()=>{const onHidden=()=>{if(document.hidden)audio.current?.pause()};document.addEventListener('visibilitychange',onHidden);return()=>{document.removeEventListener('visibilitychange',onHidden);if(inter.current)clearInterval(inter.current);audio.current?.dispose();audio.current=null;}},[]);
 useEffect(()=>{const d=dialog.current;if(sheet&&d&&!d.open)d.showModal();if(!sheet&&d?.open)d.close();},[sheet]);
 const wait=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
 async function spin(){
  if(!game||lock.current||loading)return;
  const a=audioEngine();a.configure(sound,music);a.unlock();
  if(game.round.completed_at){a.click();await act('newRound');return;}
  lock.current=true;setBusy(true);setError('');setReveal(false);a.startSpin();
  try{
   const resultPromise=api('spin',{roundId:game.round.id,requestId:crypto.randomUUID()});
   if(motion)inter.current=setInterval(()=>setGrid(Array.from({length:9},()=>SYMBOLS[Math.floor(Math.random()*6)].id as SymbolId)),75);
   const [data]=await Promise.all([resultPromise,wait(motion?730:0)]);
   if(inter.current){clearInterval(inter.current);inter.current=null;}a.stopSpin();
   const result=(data.reveal?.grid||data.last?.grid||initial) as SymbolId[];
   if(motion){for(let col=0;col<3;col++){setGrid(prev=>prev.map((x,i)=>i%3===col?result[i]:x));a.reelStop(col);await wait(130);}}
   if(!motion)a.reelStop(2);apply(data);setReveal(true);if(data.last)a.result(data.last.match,!!data.round.completed_at);
  }catch(e){setError((e as Error).message);try{apply(await api('load'))}catch{}}
  finally{a.stopSpin();if(inter.current)clearInterval(inter.current);inter.current=null;lock.current=false;setBusy(false);}
 }
 async function act(action:string,args:Record<string,unknown>={}){
  if(lock.current)return;lock.current=true;setBusy(true);setError('');setInfo('');
  try{apply(await api(action,args));if(action==='newRound')setReveal(false);}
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
 const realm=(game?.artifacts.length||0)>=5?'Throne of Eclipse':(game?.artifacts.length||0)>=3?'Forgotten Depths':(game?.artifacts.length||0)>=1?'Astral Sanctuary':'Whispering Woods';
 const matched=!!game?.last?.points;
 return <main className={'world '+(!motion?'reduced':'')} onClickCapture={e=>{const target=e.target instanceof Element?e.target.closest('button'):null;if(sound&&target&&!target.disabled&&!target.matches('.spin-button,[data-audio-toggle]')){const a=audioEngine();a.configure(sound,music);a.unlock();a.click()}}}>
  <div className="veil"/>
  <section className="game" aria-label="Fortune Realm arcade">
   <header className="topline">
    <div className="points"><span className="star-token">✦</span><span><small>REALM POINTS</small><strong>{int(game?.player.points||0)}</strong></span></div>
    <div style={{display:'flex',gap:8,alignItems:'center'}}><button className="icon-button" data-audio-toggle aria-label={sound?'Mute sound':'Unmute sound'} aria-pressed={sound} title={sound?'Mute sound':'Unmute sound'} onClick={()=>audioPrefs(!sound,music)}><Icon name={sound?'sound':'muted'}/></button><button className="icon-button" aria-label="Settings" onClick={()=>show('settings')}><Icon name="settings"/></button></div>
   </header>
   <div className="brand"><div className="brand-kicker">✦ &nbsp; N Y R O S &nbsp; ✦</div><h1>Fortune <em>Realm</em></h1><div className="realm-name"><i/> {realm} <i/></div></div>
   <div className="scene">
    <div className={'machine '+(busy?'spinning':'')+(reveal&&matched?' rewarded':'')}>
     <div className="arch"><div className="crest">✧</div><span className="machine-title">{completed?'ROUND COMPLETE':'THE ORACLE'}</span></div>
     <div className="reels" aria-label="Three reel game">
      {grid.map((s,i)=><div key={i} className={'tile '+(i>=3&&i<6?'payline':'')+(reveal&&matched&&i>=3&&i<6&&(game?.last?.match==='triple'||grid.slice(3,6).filter(x=>x===s).length>1)?'matching':'')}><Symbol id={s}/></div>)}
     </div>
     <div className="result" aria-live="polite">{busy?'The oracle awakens…':completed?int(game?.round.score||0)+' POINTS THIS ROUND':loading?'Entering the realm…':game?.last?(game.last.points>0?'✦  +'+int(game.last.points)+' POINTS':'No match'):'Discover your first artifact'}</div>
    </div>
    <div className="nyros-line">{busy?'“Let us see…”':completed?'“Well played, wanderer.”':game?.last?.match==='triple'?'“A new discovery.”':game?.last?.match==='none'?'“Hmm. Next time.”':'“Go on, wanderer.”'}</div>
   </div>
   <div className="round-bar"><span className="round-label">TURNS</span><div className="segments">{Array.from({length:TURNS},(_,i)=><i key={i} className={i<(game?.round.turns||0)?'used':''}/>)}</div><span className="round-count">{game?.round.turns||0}/{TURNS}</span></div>
   <div className="action-zone">
    <div className={'mascot '+(reveal&&matched?'perked':'')+(busy?'watching':'')} role="img" aria-label="Nyros, the charcoal cat guardian"/>
    {loading?<div className="status" role="status">Opening the realm…</div>:null}
    {error&&!sheet?<div role="alert" className="status error">{error} <button className="small-link" onClick={load}>Retry</button></div>:null}
    <button className={'spin-button '+(busy?'locked':'')} disabled={busy||loading||!game} onClick={spin}><span>{busy?'…':completed?'NEW ROUND':'SPIN'}</span><small>{completed?'Play a fresh round':'FREE TURN'}</small></button>
   </div>
   {completed&&game&&!game.player.registered?<button className="save-link" onClick={()=>show('profile')}>Save your progress</button>:null}
   <nav className="bottom-nav" aria-label="Game navigation">
    {(['collection','friends','profile'] as const).map(x=><button key={x} onClick={()=>show(x)}><Icon name={x}/><span>{x==='collection'?'Collection':x==='friends'?'Friends':'Profile'}</span></button>)}
   </nav>
   <footer>Free arcade game · No real-money wagers <button onClick={()=>show('rules')}>Rules</button></footer>
  </section>
  <dialog ref={dialog} onCancel={e=>{e.preventDefault();show(null)}} onClick={e=>{if(e.target===dialog.current)show(null)}} className="sheet">
   <div className="sheet-content">
    <div className="sheet-head"><h2>{sheet==='collection'?'Your Collection':sheet==='friends'?'Friend Rooms':sheet==='profile'?'Your Profile':sheet==='settings'?'Settings':'How to play'}</h2><button className="icon-button" aria-label="Close" onClick={()=>show(null)}><Icon name="close"/></button></div>
    {error?<div className="notice error" role="alert">{error}</div>:null}{info?<div className="notice" role="status">{info}</div>:null}
    {sheet==='collection'?<><p className="muted">Match three symbols to discover an artifact. {game?.artifacts.length||0} of 6 discovered.</p><div className="collection-grid">{SYMBOLS.map(s=>{const has=game?.artifacts.includes(s.id as SymbolId);return <div key={s.id} className={'collect-item '+(has?'':'unknown')}><Symbol id={s.id as SymbolId}/><strong>{s.name}</strong><small>{has?'Discovered':'Locked'}</small></div>})}</div></>:null}
    {sheet==='friends'?<>{game?.room?<><p className="muted">Share this private code with friends. Each completed ten-turn round counts.</p><div className="room-code"><strong>{game.room.code}</strong><button aria-label="Copy room code" onClick={async()=>{try{await navigator.clipboard.writeText(game.room!.code);setInfo('Code copied.')}catch{setInfo('Copy the room code manually.')}}}><Icon name="copy"/></button></div><div className="board">{game.leaderboard.map((p,i)=><div className="board-row" key={i}><span>{i+1}</span><span>{p.name}{p.isMe?' (you)':''}</span><strong>{int(p.score)}</strong></div>)}</div><div className="sheet-actions"><button className="secondary" onClick={()=>act('load')} disabled={busy}>Refresh</button><button className="secondary" onClick={()=>act('leaveRoom')} disabled={busy}>Leave room</button></div></>:<><p className="muted">Create a private room, share its code, and compare your best completed round.</p><button className="primary" onClick={()=>act('createRoom')} disabled={busy||loading}>Create room</button><form onSubmit={e=>{e.preventDefault();void act('joinRoom',{code:roomCode})}}><label htmlFor="room-code">Have a room code?</label><input id="room-code" value={roomCode} onChange={e=>setRoomCode(e.target.value.toUpperCase())} maxLength={8} placeholder="ENTER CODE" autoComplete="off" required/><button className="secondary full" disabled={busy||loading}>Join room</button></form></>}</>:null}
    {sheet==='profile'?<><div className="profile-stats"><div><small>Points</small><strong>{int(game?.player.points||0)}</strong></div><div><small>Best round</small><strong>{int(game?.player.best||0)}</strong></div><div><small>Rounds</small><strong>{game?.player.rounds||0}</strong></div></div><form onSubmit={e=>{e.preventDefault();void act('rename',{name})}}><label htmlFor="display-name">Display name</label><div className="inline-form"><input id="display-name" value={name} maxLength={24} onChange={e=>setName(e.target.value)}/><button className="secondary" disabled={busy}>Save</button></div></form>{game?.player.registered?<><p className="notice">Account linked. Your progress is saved.</p><button className="secondary full" onClick={async()=>{setAccountBusy(true);try{await authClient.signOut();await load()}catch{setError('Unable to sign out.')}finally{setAccountBusy(false)}}} disabled={accountBusy}>Sign out</button></>:<><div className="section-divider"/><h3>Save across devices</h3><p className="muted">Guests can play without an account. Register to keep your discoveries and scores.</p>{game?.authAvailable?<><div className="tabs"><button className={mode==='signup'?'selected':''} onClick={()=>setMode('signup')}>Register</button><button className={mode==='login'?'selected':''} onClick={()=>setMode('login')}>Sign in</button></div><form onSubmit={account}><label htmlFor="email">Email address</label><input id="email" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/><label htmlFor="password">Password</label><input id="password" type="password" autoComplete={mode==='signup'?'new-password':'current-password'} required minLength={mode==='signup'?10:1} value={password} onChange={e=>setPassword(e.target.value)}/><button className="primary" disabled={accountBusy}>{accountBusy?'Saving…':mode==='signup'?'Create account':'Sign in & save'}</button></form></>:<p className="notice">Account registration is being configured. Your guest progress is saved on this device for now.</p>}</>}</>:null}
    {sheet==='settings'?<><div className="setting"><span><strong>Game audio</strong><small>Reels, buttons and score sounds</small></span><input type="checkbox" role="switch" aria-label="Game audio" checked={sound} onChange={e=>audioPrefs(e.target.checked,music)}/></div><div className="setting"><span><strong>Realm ambience</strong><small>Optional quiet fantasy soundtrack</small></span><input type="checkbox" role="switch" aria-label="Realm ambience" checked={music} onChange={e=>audioPrefs(e.target.checked?true:sound,e.target.checked)}/></div><div className="setting"><span><strong>Animations</strong><small>Reel movement and visual effects</small></span><input type="checkbox" role="switch" checked={motion} onChange={e=>{setMotion(e.target.checked);localStorage.setItem('fortune-motion',e.target.checked?'on':'off')}}/></div><button className="secondary full" onClick={()=>show('rules')}>View game rules and odds</button></>:null}
    {sheet==='rules'?<><p>Every round includes ten free spins. Only the middle row counts. You never spend or wager points.</p><div className="odds"><div><strong>55.56%</strong><span>No match · 0 points</span></div><div><strong>41.67%</strong><span>Exactly two match · 25 points</span></div><div><strong>2.78%</strong><span>Three match · artifact discovery</span></div></div><p className="muted">Each of the six symbols is equally likely at each reel. Any particular three-match has probability 1 in 216. Outcomes are drawn on the server.</p><div className="rules-list">{SYMBOLS.map(s=><div key={s.id}><Symbol id={s.id as SymbolId}/><span>{s.name}</span><strong>{int(s.score)}</strong></div>)}</div><p className="muted">Points have no monetary value and cannot be traded, sold, or redeemed. No purchases or cashout.</p></>:null}
   </div>
  </dialog>
 </main>
}
