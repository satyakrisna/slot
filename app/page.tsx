'use client';
import {REALMS,realmAt} from '@/lib/realm.mjs';
import {useEffect,useRef,useState} from 'react';
import {createAuthClient} from '@neon/auth/next';
import {SYMBOLS,winTier,WAGER_OPTIONS,FINISH_GOAL} from '@/lib/rules.mjs';
import {RealmAudio} from '@/lib/audio';
import {FestivalEffects} from './festival-effects';
import {Reels,Symbol,REEL_STOP_MS,type ReelPhase,type SymbolId} from './reels';
import {shareAchievement} from '@/lib/brag';
import {Avatar,ProfileCard,ProfileEditor,type Profile,type ProfileEdit,type Achievement} from './player-profile';
type Tier='double'|'triple'|'ultra'|'rampage';
type InstallEvent=Event & {prompt():Promise<void>;userChoice:Promise<{outcome:string}>};
type SpinResult={grid:SymbolId[];points:number;match:string;turn:number;bonus_awarded:number;base_points:number;combo_streak:number;combo_multiplier:number;spin_reward:number;achievement_reward:number;unlocked_achievements:string[];charm_used:boolean;charm_rerolled:boolean;wager:number;wager_payout:number;wager_profit:number;wager_lost:number;free_points:number;realm_multiplier:number};
type GameState={player:{name:string;registered:boolean;points:number;best:number;rounds:number;publicName:boolean};round:{id:string;turns:number;score:number;completed_at:string|null;bonus_turns:number};last:SpinResult|null;artifacts:SymbolId[];achievements:Achievement[];profile:Profile;profileDetail?:Profile;leaderboard:{id:string;name:string;score:number;best:number;rank:number;isMe:boolean;achievementCount:number;avatar:string;frame:string;background:string;photo:string|null}[];bank:{balance:number;capacity:number;rewardCap:number;refillIntervalMs:number;nextRefillAt:string|null;freeRefillAvailable:boolean;freeRefillAt:string|null;freeRefillAmount:number};realm:{title:string;points:number;multiplier:number;next:number|null;spinCost:number;charmCost:number;dailyPoints:number};blessing:{availableAt:string|null;spinAmount:number;pointAmount:number};combo:{streak:number;multiplier:number};goal:{points:number;completed:boolean;completedAt:string|null};wallet:{earnedPoints:number;availablePoints:number;spentPoints:number;dailyPointsGranted:number;dailyGrantAvailable:boolean;dailyGrantAt:string|null;dailyGrantAmount:number;dailyGrantThreshold:number;wagerOptions:number[]};shop:{spinPack:{cost:number;amount:number};luckyCharm:{cost:number;active:boolean}};serverNow:number;authAvailable:boolean;reveal?:SpinResult};
const tierTitles:Record<Tier,string>={double:'DOUBLE KILL!',triple:'TRIPLE KILL!',ultra:'ULTRA KILL!',rampage:'RAMPAGE!'};
const tierSub:Record<Tier,string>={double:'BHAP!',triple:'ZHANG!',ultra:'VHOM!',rampage:'BHAP! ZHANG! VHOM!'};
const authClient=createAuthClient();
const initial:SymbolId[]=['moon','feather','orb','relic','crystal','seal','orb','moon','feather'];
const int=(n:number)=>new Intl.NumberFormat('en-US').format(n);
const compact=(n:number)=>n>=100000?new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:2}).format(n):int(n);
function Icon({name}:{name:string}){
 const paths:Record<string,React.ReactNode>={
 settings:<><path d="M9 3h6l.6 3 2 .9 2.5-1.6 3 5.2-2.4 2.1-.1 2.2 2.2 2.1-3 5.1-2.8-1-1.8 1-.4 2.9H9L8.4 22l-1.9-1-2.7 1-3-5.1L3 14.7l-.1-2.1L.6 10.5l3-5.2L6.1 7l2-.9Z" transform="translate(1 -1) scale(.92)"/><circle cx="12" cy="12" r="3.2"/></>,
 collection:<><path d="M8 3h8l3 4-2 8-5 3-5-3-2-8 3-4Z"/><path d="m9 17-2 5 5-2 5 2-2-5M12 6l1.1 2.2 2.4.3-1.7 1.7.4 2.4-2.2-1.1-2.2 1.1.4-2.4-1.7-1.7 2.4-.3Z"/></>,
 rank:<><path d="M7 3h10v7c0 3-2 5-5 5s-5-2-5-5V3ZM7 5H3v2a5 5 0 0 0 4 5M17 5h4v2a5 5 0 0 1-4 5M12 15v5m-5 1h10"/></>,
 ticket:<><path d="M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4V6ZM14 6v2m0 3v2m0 3v2"/></>,
 gem:<><path d="m12 2 9 8-9 12L3 10l9-8Z"/><path d="M3 10h18M12 2l-4 8 4 12 4-12-4-8Z"/></>,
 spin:<><path d="M19.5 10a7.8 7.8 0 1 0-2 7.4M19.5 4.7v5.5h-5.5"/><path d="m12 7 1.3 3.7 3.7 1.3-3.7 1.3L12 17l-1.3-3.7L7 12l3.7-1.3L12 7Z"/></>,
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
 const [wager,setWager]=useState(0),[finish,setFinish]=useState(false);
 const [profileDetail,setProfileDetail]=useState<Profile|null>(null),[profileRank,setProfileRank]=useState<number|undefined>(),[profileLoading,setProfileLoading]=useState(false);
 const profileRequest=useRef(0),stateEpoch=useRef(0);
 const [grid,setGrid]=useState<SymbolId[]>(initial),[target,setTarget]=useState<SymbolId[]>(initial),[phase,setPhase]=useState<ReelPhase>('idle'),[reelSerial,setReelSerial]=useState(0);
 const [busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const [sheet,setSheet]=useState<'collection'|'rank'|'profile'|'settings'|'rules'|'shop'|'install'|null>(null);
 const [sound,setSound]=useState(true),[music,setMusic]=useState(true),[motion,setMotion]=useState(true),[reveal,setReveal]=useState(false);
 const [blessingChoice,setBlessingChoice]=useState<'spins'|'points'|null>(null),[blessingReward,setBlessingReward]=useState<'spins'|'points'|null>(null);
 const [name,setName]=useState(''),[mode,setMode]=useState<'signup'|'login'>('signup');
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[accountBusy,setAccountBusy]=useState(false),[info,setInfo]=useState('');
 const [tier,setTier]=useState<Tier|null>(null),[serial,setSerial]=useState(0),[newAwards,setNewAwards]=useState<string[]>([]);
 const [previewTier,setPreviewTier]=useState<Tier|null>(null);
 const [catMessage,setCatMessage]=useState(''),[catTap,setCatTap]=useState(0);
 const [serverOffset,setServerOffset]=useState(0),[now,setNow]=useState(0),[collectionTab,setCollectionTab]=useState<'artifacts'|'achievements'>('achievements');
 const [installEvent,setInstallEvent]=useState<InstallEvent|null>(null),[installed,setInstalled]=useState(false);
 const [volume,setVolume]=useState(1),[announcer,setAnnouncer]=useState(true);
 const init=useRef(false),lock=useRef(false),audio=useRef<RealmAudio|null>(null),dialog=useRef<HTMLDialogElement|null>(null);
 const audioEngine=()=>audio.current??(audio.current=new RealmAudio());
 function audioPrefs(enabled:boolean,ambient:boolean){setSound(enabled);setMusic(ambient);try{localStorage.setItem('fortune-sound',enabled?'yes':'no');localStorage.setItem('fortune-music',ambient?'yes':'no')}catch{}const a=audioEngine();a.configure(enabled,ambient);a.setVolume(volume);a.setAnnouncer(announcer);if(enabled){a.unlock();a.click()}}
 const apply=(data:GameState)=>{stateEpoch.current++;setGame(data);setWager(v=>v<=data.wallet.availablePoints?v:0);setGrid(data.last?.grid??initial);setName(data.player.name);const t=Date.now();setNow(t);setServerOffset(data.serverNow-t);};
 async function load(){setLoading(true);setError('');try{apply(await api('load'))}catch(e){setError((e as Error).message)}finally{setLoading(false)}}
 useEffect(()=>{if(init.current)return;init.current=true;try{const prefs=window.localStorage;const enabled=prefs.getItem('fortune-sound')!=='no',ambient=prefs.getItem('fortune-music')!=='no';setSound(enabled);setMusic(ambient);audioEngine().configure(enabled,ambient);const vol=Number(prefs.getItem('fortune-volume')??'1');const speak=prefs.getItem('fortune-announcer')!=='no';setVolume(Number.isFinite(vol)?Math.max(0,Math.min(1,vol)):1);setAnnouncer(speak);audioEngine().setVolume(Number.isFinite(vol)?vol:1);audioEngine().setAnnouncer(speak);setMotion(prefs.getItem('fortune-motion')!=='off'&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)}catch{}void load();},[]);
 useEffect(()=>{const onHidden=()=>{if(document.hidden)audio.current?.pause()};document.addEventListener('visibilitychange',onHidden);return()=>{document.removeEventListener('visibilitychange',onHidden);audio.current?.dispose();audio.current=null;}},[]);
 useEffect(()=>{const onInstall=(e:Event)=>{e.preventDefault();setInstallEvent(e as InstallEvent)};const onInstalled=()=>{setInstalled(true);setInstallEvent(null)};window.addEventListener('beforeinstallprompt',onInstall);window.addEventListener('appinstalled',onInstalled);setInstalled(window.matchMedia('(display-mode: standalone)').matches||!!(navigator as Navigator & {standalone?:boolean}).standalone);if('serviceWorker' in navigator&&process.env.NODE_ENV==='production')void navigator.serviceWorker.register('/sw.js').catch(()=>{});return()=>{window.removeEventListener('beforeinstallprompt',onInstall);window.removeEventListener('appinstalled',onInstalled)}},[]);
 async function installGame(){if(installed){setInfo('Nyros Festival is already installed.');return}if(installEvent){try{await installEvent.prompt();const choice=await installEvent.userChoice;setInstallEvent(null);if(choice.outcome==='accepted')setInstalled(true)}catch{setSheet('install')}}else setSheet('install')}
 useEffect(()=>{const d=dialog.current;if(sheet&&d&&!d.open)d.showModal();if(!sheet&&d?.open)d.close();},[sheet]);
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer)},[]);
 useEffect(()=>{if(!previewTier)return;const timer=setTimeout(()=>setPreviewTier(null),previewTier==='rampage'?4500:3200);return()=>clearTimeout(timer)},[previewTier,serial]);
 useEffect(()=>{if(!catMessage)return;const timer=setTimeout(()=>setCatMessage(''),4400);return()=>clearTimeout(timer)},[catMessage,catTap]);
 useEffect(()=>{if(!tier&&!newAwards.length)return;const timer=setTimeout(()=>{setTier(null);setNewAwards([])},tier==='rampage'?4200:tier==='ultra'?3300:2600);return()=>clearTimeout(timer)},[tier,serial,newAwards.length]);
 useEffect(()=>{
  if(!game||busy)return;
  let cancelled=false;let fetching=false;
  const refresh=async()=>{if(document.hidden||lock.current||fetching)return;fetching=true;const epoch=stateEpoch.current;try{const data=await api('rank');if(!cancelled&&!lock.current&&epoch===stateEpoch.current)setGame(g=>g?{...g,leaderboard:data.leaderboard}:g);}catch{}finally{fetching=false}};
  if(sheet==='rank')void refresh();
  const timer=setInterval(refresh,sheet==='rank'?10000:30000);
  window.addEventListener('focus',refresh);
  return()=>{cancelled=true;clearInterval(timer);window.removeEventListener('focus',refresh)};
 },[!!game,busy,sheet]);
 const serverTime=now+serverOffset;
 const refillAt=game?.bank.nextRefillAt?Date.parse(game.bank.nextRefillAt):0;
 const elapsedRefills=refillAt&&serverTime>=refillAt?Math.floor((serverTime-refillAt)/(game?.bank.refillIntervalMs||180000))+1:0;
 const balance=game?Math.min(game.bank.rewardCap,game.bank.balance>=game.bank.capacity?game.bank.balance:Math.min(game.bank.capacity,game.bank.balance+elapsedRefills)):0;
 const nextRefill=balance<(game?.bank.capacity||12)&&refillAt?Math.max(0,Math.ceil((refillAt+elapsedRefills*(game?.bank.refillIntervalMs||180000)-serverTime)/1000)):0;
 const refillText=nextRefill?Math.floor(nextRefill/60)+':'+String(nextRefill%60).padStart(2,'0'):'';
 const wagerOptions=game?.wallet.wagerOptions||WAGER_OPTIONS;
 const availablePoints=game?.wallet.availablePoints||0;
 const wagerIndex=Math.max(0,wagerOptions.indexOf(wager));
 const blessingAt=game?.blessing?.availableAt?Date.parse(game.blessing.availableAt):0;
 const blessingReady=!!game&&serverTime>=blessingAt;
 const blessingSeconds=Math.max(0,Math.ceil((blessingAt-serverTime)/1000));
 const blessingCountdown=blessingSeconds>=3600?Math.floor(blessingSeconds/3600)+'h '+String(Math.floor(blessingSeconds%3600/60)).padStart(2,'0')+'m':Math.floor(blessingSeconds/60)+'m '+String(blessingSeconds%60).padStart(2,'0')+'s';
 const blessingSpins=game?.blessing?.spinAmount||12;
 const blessingPoints=game?.blessing?.pointAmount||1000;
 const canBlessSpins=balance+blessingSpins<=(game?.bank.rewardCap||24);
 const realm=game?.realm||realmAt(0);
 const finished=!!game?.goal.completed;
 const wait=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
 async function spin(){
  if(!game||lock.current||loading||balance<1||wager>game.wallet.availablePoints)return;
  const a=audioEngine();a.configure(sound,music);a.setVolume(volume);a.setAnnouncer(announcer);a.unlock();
  lock.current=true;setBusy(true);setError('');setReveal(false);setTier(null);setPreviewTier(null);setCatMessage('');setNewAwards([]);setReelSerial(n=>n+1);if(motion)setPhase('rolling');a.startSpin();
  try{
   const resultPromise=api('spin',{roundId:game.round.id,requestId:crypto.randomUUID(),wager});
   const [data]=await Promise.all([resultPromise,wait(motion?300:0)]);
   const result=(data.reveal?.grid||data.last?.grid||initial) as SymbolId[];
   if(motion){setTarget(result);setPhase('settling');a.settleSpin(REEL_STOP_MS[2]);let previous=0;for(let col=0;col<3;col++){await wait(REEL_STOP_MS[col]-previous);previous=REEL_STOP_MS[col];a.reelStop(col);if(col===2)a.stopSpin();}}
   else{a.stopSpin();a.reelStop(2);}
   const unlocked=new Set(game.achievements.filter(x=>x.unlocked).map(x=>x.id));const earned=data.achievements.filter(x=>x.unlocked&&!unlocked.has(x.id));setNewAwards(earned.map(x=>x.name));
   if(data.goal.completed&&!game.goal.completed)setFinish(true);apply(data);setPhase('idle');setReveal(true);if(data.last){const base=data.last.base_points??data.last.points;const win=winTier(data.last.match,base) as Tier|null;setTier(win);setSerial(n=>n+1);a.result(data.last.match,false,base,data.last.combo_streak,earned);}
  }catch(e){setError((e as Error).message);try{apply(await api('load'))}catch{}}
  finally{a.stopSpin();setPhase('idle');lock.current=false;setBusy(false);}
 }
 async function act(action:string,args:Record<string,unknown>={}){
  if(lock.current)return;lock.current=true;setBusy(true);setError('');setInfo('');
  try{apply(await api(action,args));if(action==='claimBlessing'){setBlessingReward(args.reward as 'spins'|'points');setBlessingChoice(null);setReveal(false);audioEngine().shopCue('refill');}else if(action==='purchase'){setInfo('ZHANG! Item added.');setReveal(false);if(args.item==='luckyCharm')audioEngine().shopCue('charm');}}
  catch(e){setError((e as Error).message);if(action==='claimBlessing'||action==='purchase'){try{apply(await api('load'))}catch{}}}finally{lock.current=false;setBusy(false)}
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
 const show=(s:typeof sheet)=>{profileRequest.current++;setProfileLoading(false);setProfileDetail(null);setError('');setInfo('');setSheet(s);if(s==='shop'){setBlessingChoice(null);setBlessingReward(null);if(!busy)audioEngine().shopCue('empty');}};
 async function viewProfile(id:string,r:number){const req=++profileRequest.current;setProfileLoading(true);setError('');try{const data=await api('profileDetail',{playerId:id});if(req===profileRequest.current&&data.profileDetail){setProfileDetail(data.profileDetail);setProfileRank(r)}}catch(e){if(req===profileRequest.current)setError((e as Error).message)}finally{if(req===profileRequest.current)setProfileLoading(false)}}
 async function saveProfile(draft:ProfileEdit){if(lock.current)throw Error('Please wait');lock.current=true;setBusy(true);setError('');try{apply(await api('saveProfile',draft));setInfo('Profile saved. BHAP!')}catch(e){setError((e as Error).message);throw e}finally{lock.current=false;setBusy(false)}}
 const rankRow=game?.leaderboard.find(x=>x.isMe);
 const rank=rankRow?.rank;
 const activeTier=tier||previewTier;
 const isPreview=!!previewTier&&!tier;
 const matched=!!game?.last?.points;
 const lastWager=game?.last?.wager||0;
 const lastLoss=game?.last?.wager_lost||0;
 const rewards=(game?.last?.spin_reward||0)+(game?.last?.achievement_reward||0);
 const combo=game?.combo.streak||0;
 const lastRealm=game?.last?.realm_multiplier||1;
 const comicReaction=['BHAP!','ZHANG!','VHOM!'][(game?.last?.turn||0)%3];
 return <main className={'world '+(!motion?'reduced':'')} onClickCapture={e=>{const target=e.target instanceof Element?e.target.closest('button'):null;if(sound&&target&&!target.disabled&&!target.matches('.spin-button,[data-audio-toggle]')){const a=audioEngine();a.configure(sound,music);a.setVolume(volume);a.setAnnouncer(announcer);a.unlock();a.click()}}}>
  <div className="veil"/><div className="festival-lights" aria-hidden="true"/>
  <section className={'game festival-game '+(activeTier?'celebrating tier-'+activeTier:'')} aria-label="Fortune Realm arcade">
   {loading&&!game?<div className="splash-screen" role="status" aria-live="polite"><div className="splash-rays"/><img src="/art/nyros.webp" alt="Nyros"/><div className="brand-kicker">NYROS PRESENTS</div><h2>Fortune Realm</h2><strong>FESTIVAL</strong><div className="splash-meter"><i/></div><small>Loading…</small></div>:null}
   <div className="idle-confetti" aria-hidden="true">{Array.from({length:14},(_,i)=><i key={i} style={{left:(7+i*17)%100+'%',animationDelay:-i*1.13+'s',background:['#ffcb48','#ff6487','#60dbea','#ff8d37'][i%4]}}/>)}</div>
   <header className="topline">
    <button className="points wallet-button" onClick={()=>show('shop')} aria-label="Open point shop"><span className="star-token"><Icon name="gem"/></span><span><small>POINTS WALLET</small><strong title={int(availablePoints)}>{compact(availablePoints)}</strong></span><span className="wallet-plus">+</span></button>
    <div className="hud-tools"><button className="icon-button" data-audio-toggle aria-label={sound?'Mute sound':'Unmute sound'} aria-pressed={sound} title={sound?'Mute sound':'Unmute sound'} onClick={()=>audioPrefs(!sound,music)}><Icon name={sound?'sound':'muted'}/></button><button className="icon-button" aria-label="Settings" onClick={()=>show('settings')}><Icon name="settings"/></button></div>
   </header>
   <div className="brand"><div className="brand-kicker">NYROS</div><h1>Fortune <em>Realm</em></h1></div>
   <div className={'journey-goal '+(finished?'complete':'')}><span>{finished?'✦ DEWA TONGKRONGAN':'Journey to 1 billion'}</span><strong>{compact(game?.player.points||0)} / 1B</strong><div><i style={{width:finished?'100%':Math.min(100,100*((game?.player.points||0)-realm.points)/Math.max(1,(realm.next||FINISH_GOAL)-realm.points))+'%'}}/></div><small className="realm-progress-label">{realm.title.toUpperCase()} · ×{compact(realm.multiplier)} BASE SCORE</small><small className="realm-progress-label">{realm.next?'Next '+compact(realm.next):'Complete'}</small></div>
   <div className="scene">
    
    <div className={'machine '+(busy?'spinning':'')+(reveal&&matched?' rewarded':'')}>
     <div className="arch"><div className="crest"><Icon name="gem"/></div>{game?.shop.luckyCharm.active?<span className="machine-title">Lucky Charm ready</span>:null}</div>
     <Reels grid={grid} target={target} phase={phase} serial={reelSerial} highlight={reveal&&matched} match={game?.last?.match}/>
     <div className="result" aria-live="polite">{busy?'Rolling…':loading?'Entering the festival…':game?.last?(game.last.points>0?'✦ +'+compact(game.last.points)+' POINTS'+(game.last.combo_multiplier>1?' · ×'+game.last.combo_multiplier:'')+(lastRealm>1?' · '+compact(lastRealm)+'× realm':''):lastLoss?'No match · −'+int(lastLoss)+' stake':'No match'):'Match the center row'}</div>
    </div>
    {reveal&&lastWager>0?<div className="wager-result" role="status">{lastLoss?'Stake lost: −'+int(lastLoss):'Stake returned: '+int(lastWager)+' · Extra profit: +'+int(game?.last?.wager_profit||0)} · Base +{int(game?.last?.free_points||0)}</div>:null}
    <div className="nyros-line">{!busy&&reveal&&game?.last?.charm_used?(game.last.charm_rerolled?'🍀 CHARM USED · REROLLED ONCE':'🍀 CHARM USED · FIRST RESULT MATCHED'):busy?'':reveal&&rewards>0?'🎟 +'+rewards+' SPINS EARNED':combo>=3?'🔥 '+comicReaction:game?.last?.points?comicReaction:balance===0?'YAH…':game?.last?.match==='none'?'YAH…':''}</div>
   </div>
   <section className="stake-strip" aria-label="Optional point stake"><div className="stake-meta"><span>POINT STAKE</span><small>{wager===0?'Free spin · no points at risk':'Miss loses stake · jackpot returns ×40'}</small></div><div className="stake-actions"><button disabled={busy||wagerIndex===0} aria-label="Decrease stake" onClick={()=>setWager(wagerOptions[wagerIndex-1])}>−</button><strong title={int(wager)}>{wager===0?'FREE':compact(wager)}</strong><button disabled={busy||wagerIndex>=wagerOptions.length-1||wagerOptions[wagerIndex+1]>availablePoints} aria-label="Increase stake" onClick={()=>setWager(wagerOptions[wagerIndex+1])}>+</button></div></section>
   <div className="spin-bank"><div className="spin-bank-head"><span><Icon name="ticket"/> Spins</span><strong>{balance}<small> / {game?.bank.capacity||12}</small></strong><button className="bank-plus" onClick={()=>show('shop')} aria-label="Open spin shop">+</button></div><div className="bank-progress"><i style={{width:Math.min(100,100*balance/(game?.bank.capacity||12))+'%'}}/></div><div className="spin-bank-foot"><span>{balance>=12?'Free spins ready':nextRefill?'Next free spin in '+refillText:'Free spins refill automatically'}</span>{balance>12?<b>+{balance-12} bonus</b>:null}{combo>1?<b>🔥 COMBO ×{game?.combo.multiplier||1}</b>:null}</div></div>
   <div className="action-zone">
    <button className={'mascot mascot-button '+(reveal&&matched?'perked':'')+(busy?'watching':'')+(catMessage?' chatting':'')} aria-label="Talk to Nyros" disabled={busy} onClick={()=>{const msg=catTap%2===0?'Hmph. Apa lihat-lihat? Aku Nyros.':'BHAP! Aku Nyros, bukan kucing biasa.';setCatTap(n=>n+1);setCatMessage(msg);audioEngine().nyros(catTap)}}/>{catMessage?<div key={catTap} className="cat-bubble" role="status">{catMessage}</div>:null}
    {loading?<div className="status" role="status">Opening the realm…</div>:null}
    {error&&!sheet?<div role="alert" className="status error">{error} <button className="small-link" onClick={load}>Retry</button></div>:null}
    {balance>0?<button className={'spin-button '+(busy?'locked':'')} disabled={busy||loading||!game||wager>availablePoints} onClick={spin}><span className="spin-main"><Icon name="spin"/>{busy?'ROLLING':'SPIN'}</span><small>{busy?'':wager?'STAKE '+compact(wager)+' PTS':balance+' SPINS LEFT'}</small></button>:<button className="spin-button refill-button" disabled={busy||loading||!game} onClick={()=>show('shop')}><span className="petition-label">MOHON KEPADA<br/>DEWA</span><small>{refillText?'NEXT SPIN '+refillText:'DAILY BLESSING'}</small></button>}
    <button className="deity-shortcut" onClick={()=>show('shop')} aria-label="God STY daily blessing"><img src="/art/god-sty.webp" alt=""/><span>Dewa</span>{blessingReady?<i aria-hidden="true"/>:null}</button>
   </div>

   <nav className="bottom-nav" aria-label="Game navigation">
    {(['collection','rank','profile'] as const).map(x=><button key={x} onClick={()=>show(x)}><Icon name={x}/><span>{x==='collection'?'Awards':x==='rank'?'Rank':'Profile'}</span>{x==='rank'&&rank?<b className="nav-rank">#{rank}</b>:null}</button>)}
   </nav>
   <FestivalEffects tier={activeTier} serial={serial} motion={motion} streak={reveal&&!isPreview?combo:0}/>
   {activeTier?<div className={'win-banner ceremony-'+activeTier+(!isPreview&&combo>=3?' hot-streak':'')} role="status" aria-live="polite"><div className="ceremony-halo"/><div className="ceremony-sparks" aria-hidden="true">✧ ✦ ✧</div>{activeTier==='rampage'?<img className="ceremony-god" src="/art/god-banner.webp" alt="God STY presents the Rampage banner"/>:<div className="ceremony-shape" aria-hidden="true"><i/></div>}<div className="ceremony-copy"><strong>{tierTitles[activeTier]}</strong><span>{isPreview?'PREVIEW':tierSub[activeTier]}</span><b>{isPreview?'CELEBRATION PREVIEW':'+'+compact(game?.last?.points||0)+' POINTS'}</b>{!isPreview&&(combo>1||rewards>0)?<div className="ceremony-rewards">{combo>1?<em className="combo-banner">🔥 ×{game?.last?.combo_multiplier||1} COMBO</em>:null}{rewards>0?<em>+{rewards} SPINS</em>:null}</div>:null}</div></div>:null}
   {finish?<div className="finish-overlay" role="dialog" aria-label="One billion milestone"><img src="/art/avatar-billionaire.webp" alt="Billionaire Nyros"/><span>✦ JOURNEY COMPLETE ✦</span><h2>SATU MILIAR!</h2><strong>{int(game?.player.points||0)} lifetime points</strong><p>God STY resmi angkat kamu jadi Dewa Tongkrongan. Final achievement unlocked.</p><button className="primary" onClick={()=>{setFinish(false);show('profile')}}>View your new profile rewards</button><button className="secondary" onClick={()=>setFinish(false)}>Close celebration</button></div>:null}
   {newAwards.length>0?<div className="achievement-toast" role="status"><span>🏆</span><div><strong>Achievement unlocked{(game?.last?.achievement_reward||0)>0?' · +'+game?.last?.achievement_reward+' spins':''}</strong><small>{newAwards.join(' · ')}</small></div></div>:null}

  </section>
  <dialog ref={dialog} onCancel={e=>{e.preventDefault();show(null)}} onClick={e=>{if(e.target===dialog.current)show(null)}} className="sheet">
   <div className="sheet-content">
    <div className="sheet-head"><h2>{sheet==='collection'?'Your Awards':sheet==='rank'?(profileDetail?'Player Profile':'Global Ranking'):sheet==='profile'?'Your Profile':sheet==='settings'?'Settings':sheet==='shop'?'God STY':sheet==='install'?'Install Nyros Festival':'How to play'}</h2><button className="icon-button" aria-label="Close" onClick={()=>show(null)}><Icon name="close"/></button></div>
    {error?<div className="notice error" role="alert">{error}</div>:null}{info?<div className="notice" role="status">{info}</div>:null}
    {sheet==='collection'?<><div className="tabs"><button className={collectionTab==='achievements'?'selected':''} onClick={()=>setCollectionTab('achievements')}>Achievements</button><button className={collectionTab==='artifacts'?'selected':''} onClick={()=>setCollectionTab('artifacts')}>Collection</button></div>{collectionTab==='achievements'?<><p className="muted award-summary">{game?.achievements.filter(a=>a.unlocked).length||0} of {game?.achievements.length||46} unlocked · +2 spins for each new award</p><div className="achievement-list">{game?.achievements.map(a=><div className={'achievement-item '+(a.unlocked?'unlocked':'')} key={a.id}><span className="achievement-icon">{a.icon}</span><div><strong>{a.name}</strong><small>{a.description}</small><div className="achievement-progress"><i style={{width:(100*a.progress/a.goal)+'%'}}/></div></div><span>{a.unlocked?<button className="share-award" aria-label={'Share '+a.name} onClick={async()=>{if(!game)return;try{setInfo(await shareAchievement(a,game.player,game.player.points))}catch{setError('Unable to create share card. Please retry.')}}}>SHARE ↗</button>:int(a.progress)+'/'+int(a.goal)}</span></div>)}</div></>:<><p className="muted award-summary">Match three symbols to discover a collectible. {game?.artifacts.length||0} of 6 discovered.</p><div className="collection-grid">{SYMBOLS.map(s=>{const has=game?.artifacts.includes(s.id as SymbolId);return <div key={s.id} className={'collect-item '+(has?'':'unknown')}><Symbol id={s.id as SymbolId}/><strong>{s.name}</strong><small>{has?'Discovered':'Locked'}</small></div>})}</div></>}</>:null}
    {sheet==='rank'?profileDetail?<><button className="secondary full back-rank" onClick={()=>{setProfileDetail(null);setError('')}}>← Back to ranking</button><ProfileCard profile={profileDetail} rank={profileRank}/></>:<><p className="muted">Lifetime earned points · Live ranking</p><div className="rank-me"><span>YOUR RANK</span><strong>{rank?'#'+rank:'Unranked'}</strong><span>{int(rankRow?.score??game?.player.points??0)} pts</span></div>{profileLoading?<p className="notice" role="status">Opening player profile…</p>:null}<div className="board rank-board"><div className="board-row rank-header"><span>Rank</span><span>Player</span><span>Points</span></div>{game?.leaderboard.length?game.leaderboard.map(p=><button className={'board-row player-rank-row rank-landscape profile-bg-'+p.background+' '+(p.isMe?'is-me':'')+(p.rank<=3?' podium':'')} key={p.id} onClick={()=>p.isMe?show('profile'):viewProfile(p.id,p.rank)} disabled={profileLoading}><span>{p.rank===1?'🥇':p.rank===2?'🥈':p.rank===3?'🥉':'#'+p.rank}</span><span className="rank-player"><Avatar avatar={p.isMe?game.profile.avatar:p.avatar} photo={p.isMe?game.profile.photo:p.photo} frame={p.frame} size="small" count={p.achievementCount}/><span><strong>{p.isMe?game.player.name:p.name}</strong><small>{p.achievementCount||0} awards</small></span></span><strong>{int(p.score)} ›</strong></button>):<p className="muted">No scores yet.</p>}</div><button className="secondary full" onClick={async()=>{try{const data=await api('rank');setGame(g=>g?{...g,leaderboard:data.leaderboard}:g)}catch(e){setError((e as Error).message)}}} disabled={busy}>Refresh ranking</button></>:null}
    {sheet==='install'?<><div className="install-hero"><img src="/icons/nyros-192.png" alt="Nyros Festival app icon"/><div><strong>Nyros Festival</strong><small>Open directly from your phone's Home Screen.</small></div></div>{installed?<p className="notice">Already installed on this device.</p>:<>{installEvent?<button className="primary" onClick={installGame}>Install app now</button>:null}<h3>iPhone / iPad</h3><ol className="install-steps"><li>Open this game in Safari.</li><li>Tap Share (the square with an up arrow).</li><li>Choose Add to Home Screen, then Add.</li></ol><h3>Android</h3><ol className="install-steps"><li>Open the game in Chrome.</li><li>Tap the three-dot menu.</li><li>Choose Install app or Add to Home screen.</li></ol></>}<p className="muted">No app store download. Internet is needed for gameplay and rankings; install does not create an account automatically.</p></>:null}
    {sheet==='shop'?<>
      <div className="god-shop"><img src="/art/god-sty.webp" alt="God STY"/><div><strong>{blessingReward?'“Bagus, mohonlah padaku, rakyat jelata!”':'“Hey, antek-antek asing!”'}</strong>{blessingReward?<small className="blessing-received" role="status">✦ +{blessingReward==='spins'?blessingSpins+' spins':compact(blessingPoints)+' points'}</small>:null}</div></div>
      <div className="daily-grant blessing-panel">
       <div className="blessing-heading"><strong>Daily Blessing</strong><small>{blessingReady?'Choose one reward':'Next blessing in '+blessingCountdown}</small></div>
       <div className="blessing-options" role="group" aria-label="Daily blessing reward">
        <button className={'blessing-option '+(blessingChoice==='spins'?'chosen':'')} aria-pressed={blessingChoice==='spins'} disabled={busy||!blessingReady||!canBlessSpins} onClick={()=>setBlessingChoice('spins')}><span>🎟</span><b>+{blessingSpins}</b><small>Spins</small>{!canBlessSpins&&blessingReady?<small>Bank too full</small>:null}</button>
        <button className={'blessing-option '+(blessingChoice==='points'?'chosen':'')} aria-pressed={blessingChoice==='points'} disabled={busy||!blessingReady} onClick={()=>setBlessingChoice('points')}><span>✦</span><b title={int(blessingPoints)}>+{compact(blessingPoints)}</b><small>Points</small></button>
       </div>
       <button className="primary" disabled={busy||!blessingReady||!blessingChoice||(blessingChoice==='spins'&&!canBlessSpins)} onClick={()=>act('claimBlessing',{reward:blessingChoice})}>{busy?'Memohon…':blessingReady?'Mohon kepada Dewa':'Sudah diberkati'}</button>
      </div>
      <div className="shop-wallet"><span>POINTS WALLET</span><strong>{int(availablePoints)}</strong></div>
      <div className="shop-card"><span className="shop-icon">🎟</span><div><b>Spin Pack</b><small>+{game?.shop.spinPack.amount||3} spins · Max {game?.bank.rewardCap||24}</small></div><button className="secondary" disabled={busy||!game||game.wallet.availablePoints<game.shop.spinPack.cost||balance+game.shop.spinPack.amount>game.bank.rewardCap} onClick={()=>act('purchase',{item:'spins',requestId:crypto.randomUUID(),expectedCost:game?.shop.spinPack.cost})}>{compact(game?.shop.spinPack.cost||300)} pts</button></div>
      <div className="shop-card"><span className="shop-icon">🍀</span><div><b>Lucky Charm</b><small>Reroll one free spin miss. Match chance 44% → 69%.</small></div><button className="secondary" disabled={busy||!game||game.shop.luckyCharm.active||game.wallet.availablePoints<game.shop.luckyCharm.cost} onClick={()=>act('purchase',{item:'luckyCharm',requestId:crypto.randomUUID(),expectedCost:game?.shop.luckyCharm.cost})}>{game?.shop.luckyCharm.active?'Ready':compact(game?.shop.luckyCharm.cost||500)+' pts'}</button></div>
     </>:null}
    {sheet==='profile'?<>{game?.profile?<><ProfileCard profile={game.profile} rank={rank} actions={<ProfileEditor key={game.profile.id} profile={game.profile} busy={busy} onSave={saveProfile} onError={setError}/>}/></>:<p className="muted">Loading your profile…</p>}<div className="section-divider"/><h3>Account</h3>{game?.player.registered?<><p className="notice">Account linked. Your progress is saved.</p><button className="secondary full" onClick={async()=>{setAccountBusy(true);try{await authClient.signOut();await load()}catch{setError('Unable to sign out.')}finally{setAccountBusy(false)}}} disabled={accountBusy}>Sign out</button></>:<><h3>Save across devices</h3><p className="muted">Guests can play without an account. Register to keep your discoveries and scores.</p>{game?.authAvailable?<><div className="tabs"><button className={mode==='signup'?'selected':''} onClick={()=>setMode('signup')}>Register</button><button className={mode==='login'?'selected':''} onClick={()=>setMode('login')}>Sign in</button></div><form onSubmit={account}><label htmlFor="email">Email address</label><input id="email" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/><label htmlFor="password">Password</label><input id="password" type="password" autoComplete={mode==='signup'?'new-password':'current-password'} required minLength={mode==='signup'?10:1} value={password} onChange={e=>setPassword(e.target.value)}/><button className="primary" disabled={accountBusy}>{accountBusy?'Saving…':mode==='signup'?'Create account':'Sign in & save'}</button></form></>:<p className="notice">Account registration is being configured. Your guest progress is saved on this device for now.</p>}</>}</>:null}
    {sheet==='settings'?<><div className="setting"><span><strong>Game audio</strong><small>Reels, buttons and score sounds</small></span><input type="checkbox" role="switch" aria-label="Game audio" checked={sound} onChange={e=>audioPrefs(e.target.checked,music)}/></div><div className="setting"><span><strong>Realm ambience</strong><small>Optional festival background music</small></span><input type="checkbox" role="switch" aria-label="Realm ambience" checked={music} onChange={e=>audioPrefs(e.target.checked?true:sound,e.target.checked)}/></div><div className="setting"><span><strong>Announcer</strong><small>Win and achievement voices</small></span><input type="checkbox" role="switch" aria-label="Announcer" checked={announcer} onChange={e=>{setAnnouncer(e.target.checked);audioEngine().setAnnouncer(e.target.checked);try{localStorage.setItem('fortune-announcer',e.target.checked?'yes':'no')}catch{}}}/></div><div className="voice-preview"><small>Preview celebrations</small><div>{(['double','triple','ultra','rampage'] as const).map(t=><button key={t} className="secondary" disabled={busy} onClick={()=>{setSheet(null);setTier(null);setNewAwards([]);setPreviewTier(t);setSerial(n=>n+1);audioEngine().unlock();audioEngine().preview(t)}}>{t}</button>)}</div></div><div className="volume-setting"><label htmlFor="audio-volume">Volume · {Math.round(volume*100)}%</label><input id="audio-volume" type="range" min="0" max="1" step=".02" value={volume} onChange={e=>{const v=Number(e.target.value);setVolume(v);audioEngine().setVolume(v);try{localStorage.setItem('fortune-volume',String(v))}catch{}}}/></div><div className="setting"><span><strong>Animations</strong><small>Reel movement and visual effects</small></span><input type="checkbox" role="switch" checked={motion} onChange={e=>{setMotion(e.target.checked);localStorage.setItem('fortune-motion',e.target.checked?'on':'off')}}/></div><button className="secondary full" onClick={()=>show('install')}>Install app / Home Screen guide</button><button className="secondary full" onClick={()=>show('rules')}>View game rules and odds</button></>:null}
    {sheet==='rules'?<><p>Start with 12 free spins. One refills every 3 minutes, up to 12; earned rewards can raise the balance to 24. No cooldown between spins beyond the reel animation. Triple matches earn +1 spin; Nyros jackpot +2. Each new achievement grants +2 spins. Consecutive wins multiply base points up to ×3. A miss resets the combo. Realm multipliers grow as your lifetime score increases; they affect base score, not stake payouts.</p><div className="odds"><div><strong>55.56%</strong><span>No match · 0 points</span></div><div><strong>41.67%</strong><span>Exactly two match · 25 points</span></div><div><strong>2.78%</strong><span>Three match · collectible + earned spins</span></div></div><div className="tier-key"><b>DOUBLE KILL</b><span>Two matching symbols · 25 points</span><b>TRIPLE KILL</b><span>100–300 points</span><b>ULTRA KILL</b><span>500–750 points</span><b>RAMPAGE / JACKPOT</b><span>Three Nyros seals · 1,000 points</span></div><p className="muted">Each of the six symbols is equally likely at each reel. Any particular three-match has probability 1 in 216. Outcomes are drawn on the server.</p><div className="rules-list">{SYMBOLS.map(s=><div key={s.id}><Symbol id={s.id as SymbolId}/><span>{s.name}</span><strong>{int(s.score)}</strong></div>)}</div><h3>Realm progression</h3><div className="rules-list">{REALMS.map(r=><div key={r.points}><span>{r.title} · {compact(r.points)}</span><strong>×{compact(r.multiplier)}</strong></div>)}</div><h3>Point stakes</h3><p>Free spins are always available when you have spin chances. You can also choose a stake from your points wallet. A miss loses the stake; an exact pair returns it. A triple returns the listed multiple, including the original stake. The normal combo score is added separately; returned principal never counts toward lifetime ranking.</p><div className="rules-list"><div><span>Two match</span><strong>×1</strong></div>{SYMBOLS.map(s=><div key={s.id}><Symbol id={s.id as SymbolId}/><span>{s.name}</span><strong>×{s.score/25}</strong></div>)}</div><p className="muted">For a fair staked spin, the expected gross stake return is approximately 93.52% before the separate free base score; outcomes are independent. Lucky Charm is for free spins only. Spin packs cost 300 × realm, Lucky Charm costs 500 × realm. Daily Blessing: choose 12 spins or 1,000 × realm points every 24 hours. Gifts do not count toward rank. The journey ends at 1 billion lifetime points.</p></>:null}
   </div>
  </dialog>
 </main>
}
