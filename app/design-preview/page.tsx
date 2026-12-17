'use client';
import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {Avatar} from '../player-profile';
import {Symbol,Reels,REEL_STOP_MS,type SymbolId,type ReelPhase} from '../reels';
import {FestivalEffects} from '../festival-effects';
import {RealmAudio} from '@/lib/audio';
import {realmAt} from '@/lib/realm.mjs';
import {ACHIEVEMENTS,SYMBOLS,WAGER_OPTIONS,scoreGrid,winTier,settleWager} from '@/lib/rules.mjs';
import './preview.css';

const initialGrid:SymbolId[]=['moon','feather','orb','relic','crystal','seal','orb','moon','relic'];
const fmt=(n:number)=>n.toLocaleString('en-US');
type Tier='double'|'triple'|'ultra'|'rampage';
type Screen='home'|'awards'|'rank'|'profile'|'customize'|'settings'|'shop'|'install'|'rules';
const titles:Record<Screen,string>={home:'Fortune Realm',awards:'Awards',rank:'Champions',profile:'Profile',customize:'Customize',settings:'Settings',shop:'God STY',install:'Install game',rules:'How to play'};
const items:SymbolId[]=['moon','feather','orb','relic','crystal','seal'];
const awardCatalog=ACHIEVEMENTS.slice(0,12).map((a,i)=>({...a,unlocked:[0,1,4,5,7,8].includes(i),art:items[i%6],index:i}));
const ranked=[
 {name:'Anjay',avatar:'sultan',frame:'billionaire',score:'2,640,000',awards:18},
 {name:'Lunar',avatar:'storm',frame:'legend',score:'1,925,000',awards:12},
 {name:'Bli Nyros',avatar:'lantern',frame:'ember',score:'1,682,000',awards:10},
 {name:'You',avatar:'nyros',frame:'classic',score:'1,250',awards:6},
 {name:'Wanderer',avatar:'crystal',frame:'classic',score:'875',awards:2},
 {name:'Kucing Gaming',avatar:'seal',frame:'classic',score:'620',awards:1},
];
const frames=['classic','ember','gold','thunder','celestial','mythic','legend','jade','billionaire'];
const backgrounds=['festival','jade','lunar','solar','tide','sakura','nebula','obsidian','billionaire'];
const avatars=['nyros','lantern','storm','sultan','moon','feather','orb','relic','crystal','seal','billionaire'];
const capitalize=(s:string)=>s[0].toUpperCase()+s.slice(1);
function Medal({index}:{index:number}){return <span className="dp-medal" aria-hidden="true" style={{backgroundPosition:(index%4)*100/3+'% '+Math.floor(index/4)*50+'%'}}/>}
export default function DesignPreview(){
 const [screen,setScreen]=useState<Screen>('home'),[shopBack,setShopBack]=useState<Screen>('home'),[awardTab,setAwardTab]=useState<'medals'|'collection'>('medals'),[selected,setSelected]=useState(0);
 const [player,setPlayer]=useState(3),[avatar,setAvatar]=useState('nyros'),[frame,setFrame]=useState('classic'),[background,setBackground]=useState('festival');
 const [customTab,setCustomTab]=useState<'avatar'|'frame'|'background'>('frame');
 const [sound,setSound]=useState(true),[music,setMusic]=useState(true),[announcer,setAnnouncer]=useState(true),[motion,setMotion]=useState(true),[volume,setVolume]=useState(100);
 const [choice,setChoice]=useState<'spins'|'points'>('spins'),[blessing,setBlessing]=useState(false),[notice,setNotice]=useState(''),[win,setWin]=useState(false),[celebration,setCelebration]=useState<Tier|null>(null),[photo,setPhoto]=useState<string|null>(null);
 const file=useRef<HTMLInputElement>(null),camera=useRef<HTMLInputElement>(null),scroll=useRef<HTMLDivElement>(null),audio=useRef<RealmAudio|null>(null);
 const [wallet,setWallet]=useState(1250),[lifetime,setLifetime]=useState(1250),[spins,setSpins]=useState(8),[stakeIndex,setStakeIndex]=useState(0),[combo,setCombo]=useState(0);
 const [grid,setGrid]=useState<SymbolId[]>(initialGrid),[target,setTarget]=useState<SymbolId[]>(initialGrid),[phase,setPhase]=useState<ReelPhase>('idle'),[serial,setSerial]=useState(0),[match,setMatch]=useState('none'),[result,setResult]=useState('GOOD LUCK'),[lastGain,setLastGain]=useState(0);
 const [recharge,setRecharge]=useState(180),[charm,setCharm]=useState(false),[discovered,setDiscovered]=useState<SymbolId[]>([]),[earned,setEarned]=useState<string[]>(['first-match','thousand','points-250']);
 const sampleAwards=awardCatalog.map(a=>({...a,unlocked:earned.includes(a.id)}));
 const spinLock=useRef(false),timers=useRef<ReturnType<typeof setTimeout>[]>([]);
 const engine=()=>audio.current??(audio.current=new RealmAudio());
 const currentRealm=realmAt(lifetime),stake=WAGER_OPTIONS[stakeIndex],busy=phase!=='idle';
 const arrange=(fn:()=>void,ms:number)=>{timers.current.push(setTimeout(fn,ms))};
 useEffect(()=>{audio.current?.configure(sound,music);audio.current?.setVolume(volume/100);audio.current?.setAnnouncer(announcer)},[sound,music,volume,announcer]);
 useEffect(()=>{const tick=setInterval(()=>setRecharge(n=>n>1?n-1:180),1000);return()=>{clearInterval(tick);timers.current.forEach(clearTimeout);audio.current?.dispose()}},[]);
 useEffect(()=>{const pause=()=>{if(document.hidden)audio.current?.pause()};document.addEventListener('visibilitychange',pause);return()=>document.removeEventListener('visibilitychange',pause)},[]);
 const hadTick=useRef(false);useEffect(()=>{if(recharge!==180)hadTick.current=true;else if(hadTick.current)setSpins(s=>s<12?s+1:s)},[recharge]);
 const enableAudio=()=>{const a=engine();a.configure(sound,music);a.setVolume(volume/100);a.setAnnouncer(announcer);a.unlock();return a};
 const spin=()=>{
  if(spinLock.current||spins<1||stake>wallet)return;
  const a=enableAudio();spinLock.current=true;setWin(false);setCelebration(null);setSpins(s=>s-1);setLastGain(0);setResult('');setMatch('none');setSerial(s=>s+1);
  const roll=()=>Array.from({length:9},()=>items[Math.floor(Math.random()*items.length)]);
  let outcome=roll(), scored=scoreGrid(outcome);
  if(stake===0&&charm&&scored.match==='none'){outcome=roll();scored=scoreGrid(outcome);setCharm(false)}
  setTarget(outcome);
  const finish=()=>{
   const nextCombo=scored.match==='none'?0:Math.min(3,combo+1),settlement=settleWager(stake,scored.points,nextCombo||1,currentRealm.multiplier);
   setGrid(outcome);setPhase('idle');setMatch(scored.match);setCombo(nextCombo);setLastGain(settlement.points);
   setWallet(w=>w+settlement.points-settlement.wager_lost);setLifetime(p=>p+settlement.points);
   const bonus=scored.match==='triple'?(scored.points===1000?2:1):0;if(bonus)setSpins(s=>Math.min(24,s+bonus));
   if(scored.artifact&&!discovered.includes(scored.artifact as SymbolId))setDiscovered(d=>[...d,scored.artifact as SymbolId]);
   const tier=winTier(scored.match,scored.points) as Tier|null;setCelebration(tier);setWin(!!tier);
   setResult(settlement.points?'+'+fmt(settlement.points)+' POINTS'+(bonus?' · +'+bonus+' SPIN'+(bonus>1?'S':''):''):stake?'−'+fmt(stake)+' POINTS':'NO MATCH');
   const newAwards=ACHIEVEMENTS.filter(x=>!earned.includes(x.id)&&((x.key==='points'&&lifetime+settlement.points>=x.goal)||(x.id==='triple'&&scored.match==='triple')||(x.id==='ultra'&&tier==='ultra')||(x.id==='rampage'&&tier==='rampage')||(x.id==='bonus'&&bonus>0)));
   if(newAwards.length){setEarned(e=>[...e,...newAwards.map(x=>x.id)]);setSpins(s=>Math.min(24,s+newAwards.length));setNotice(newAwards[0].name+' unlocked · +'+newAwards.length+' spin'+(newAwards.length>1?'s':''))}
   a.stopSpin();a.result(scored.match,false,scored.points,nextCombo,newAwards);spinLock.current=false;
  };
  if(!motion){finish();return}
  a.startSpin();setPhase('rolling');arrange(()=>{setPhase('settling');a.settleSpin();REEL_STOP_MS.forEach((ms,i)=>arrange(()=>a.reelStop(i),ms));arrange(finish,REEL_STOP_MS[2]+30)},430);
 };
 const adjustStake=(delta:number)=>setStakeIndex(i=>{const n=Math.max(0,Math.min(WAGER_OPTIONS.length-1,i+delta));return WAGER_OPTIONS[n]<=wallet?n:i});
 const showCelebration=(tier:Tier)=>{if(spinLock.current)return;const a=enableAudio();setWin(true);setCelebration(tier);setSerial(s=>s+1);setLastGain(0);setScreen('home');a.result(tier==='double'?'pair':'triple',false,tier==='double'?25:tier==='triple'?300:tier==='ultra'?750:1000,0)};
 const claim=()=>{if(blessing)return;setBlessing(true);if(choice==='spins')setSpins(s=>Math.min(24,s+12));else setWallet(w=>w+currentRealm.dailyPoints);setNotice('Bagus, mohonlah padaku, rakyat jelata!')};
 const buy=(id:string)=>{const cost=id==='relic'?currentRealm.spinCost:currentRealm.charmCost;if(wallet<cost)return;if(id==='orb'&&charm)return;if(id==='relic'&&spins>=24)return;setWallet(w=>w-cost);if(id==='relic')setSpins(s=>Math.min(24,s+3));else setCharm(true);setNotice(id==='relic'?'+3 spins':'Lucky Charm equipped')};

 useEffect(()=>{scroll.current?.scrollTo(0,0)},[screen,awardTab,customTab]);
 useEffect(()=>{for(const file of ['courtyard','frames','medals','cabinet','spin','patron']){const image=new Image();image.src='/design-preview/'+file+'.webp'}},[]);
 useEffect(()=>{if(!notice)return;const t=setTimeout(()=>setNotice(''),2200);return()=>clearTimeout(t)},[notice]);
 useEffect(()=>{if(!win)return;const t=setTimeout(()=>{setWin(false);setCelebration(null)},4200);return()=>clearTimeout(t)},[win,celebration]);
 const go=(s:Screen)=>{if(spinLock.current)return;if(s==='shop'&&screen!=='shop')setShopBack(screen);setScreen(s);setNotice('');if(s==='profile')setPlayer(3)};
 const back=()=>{setNotice('');setScreen(screen==='shop'?shopBack:screen==='customize'?'profile':screen==='profile'&&player!==3?'rank':screen==='rules'||screen==='install'?'settings':'home')};
 const selectPhoto=(f?:File)=>{if(!f)return;const r=new FileReader();r.onload=()=>{setPhoto(String(r.result));setAvatar('photo')};r.readAsDataURL(f)};
 const liveRanked=ranked.map((p,i)=>({...p,idx:i,...(i===3?{score:fmt(lifetime),awards:earned.length,avatar,frame}:null)})).sort((a,b)=>Number(b.score.replaceAll(',',''))-Number(a.score.replaceAll(',','')));
 const ownRank=liveRanked.findIndex(p=>p.idx===3)+1;
 const portrait=liveRanked.find(p=>p.idx===player)!,award=sampleAwards[selected];
 const shownAvatar=player===3?avatar:portrait.avatar,shownFrame=player===3?frame:portrait.frame;
 return <main className={'dp-root '+(!motion?'dp-still':'')}>
 <div className={'dp-device dp-screen-'+screen}>
 {screen==='home'?<div className={'dp-live '+(win?'dp-live-win':'')} aria-label="Playable Fortune Realm">
  <div className="dp-fireflies" aria-hidden="true">{Array.from({length:12},(_,i)=><i key={i} style={{'--x':(i*27%100)+'%','--y':(12+i*11%75)+'%','--delay':(-i*.67)+'s','--duration':(4+i%5)+'s'} as CSSProperties}/>)}</div>
  <header className="dp-live-top"><button className="dp-wallet dp-live-wallet" onClick={()=>go('shop')} aria-label="Open point shop"><span className="dp-coin">✦</span><strong>{fmt(wallet)}</strong><span>+</span></button><span className="dp-live-actions"><button className="dp-action" aria-label={sound?'Mute sound':'Unmute sound'} onClick={()=>{const a=engine();setSound(!sound);a.configure(!sound,music);if(!sound)a.unlock()}}><i className={'dp-sound-icon '+(!sound?'muted':'')}/></button><button className="dp-action" aria-label="Settings" onClick={()=>go('settings')}>⚙</button></span></header>
  <div className="dp-title"><span>— N Y R O S —</span><h1>Fortune Realm</h1><div className="dp-journey"><span>{fmt(lifetime)} / 1B</span><i style={{width:Math.max(.6,Math.min(100,lifetime/10000000))+'%'}}/></div></div>
  <section className="dp-cabinet-space" aria-label="Reels">
   <div className="dp-cabinet">
    <div className="dp-bulbs dp-bulbs-top">{Array.from({length:9},(_,i)=><i key={i} style={{'--bulb':i} as CSSProperties}/>)}</div>
    <div className={'dp-reel-inner '+(busy?'spinning':'')}><Reels grid={grid} target={target} phase={phase} serial={serial} highlight={win&&match!=='none'} match={match}/></div>
    <div className="dp-bulbs dp-bulbs-bottom">{Array.from({length:9},(_,i)=><i key={i} style={{'--bulb':8-i} as CSSProperties}/>)}</div>
    {win&&celebration?<div className={'dp-live-banner dp-tier-'+celebration}><strong>{celebration==='rampage'?'RAMPAGE!':celebration.toUpperCase()+' KILL!'}</strong>{lastGain>0?<span>+{fmt(lastGain)} POINTS</span>:<span>CELEBRATION PREVIEW</span>}</div>:null}
   </div>
  </section>
  <div className="dp-live-result" aria-live="polite">{busy?'':result}{combo>1&&!busy?<span> · ×{combo}</span>:null}</div>
  <section className="dp-live-console"><div className="dp-stake-control"><label>STAKE</label><div><button aria-label="Decrease stake" disabled={busy||stakeIndex===0} onClick={()=>adjustStake(-1)}>−</button><strong>{stake===0?'FREE':fmt(stake)}</strong><button aria-label="Increase stake" disabled={busy||stakeIndex===WAGER_OPTIONS.length-1||WAGER_OPTIONS[stakeIndex+1]>wallet} onClick={()=>adjustStake(1)}>+</button></div></div><div className="dp-bank-control"><div><label>SPINS</label><strong aria-live="polite">{spins}<small> / 12</small></strong><button aria-label="Get spins" onClick={()=>go('shop')}>+</button></div><div className="dp-bank-track"><i style={{width:Math.min(100,spins/12*100)+'%'}}/></div><small>{spins>=12?'Ready':('Next '+Math.floor(recharge/60)+':'+String(recharge%60).padStart(2,'0'))}</small></div></section>
  <div className="dp-spin-stage"><button className="dp-mascot" aria-label="Talk to Nyros" onClick={()=>setNotice('Hey, antek-antek asing!')}><img src="/art/nyros.webp" alt="Nyros"/></button><button className="dp-live-spin" disabled={busy||spins===0||stake>wallet} aria-label="Spin" aria-busy={busy} onClick={spin}><strong>SPIN</strong><small>{spins} LEFT</small></button><button className="dp-god-btn" aria-label="Visit God STY" onClick={()=>go('shop')}><img src="/design-preview/patron.webp" alt="God STY"/><span>Dewa</span></button></div>
  <nav className="dp-live-nav" aria-label="Game navigation"><button onClick={()=>go('awards')}><span className="dp-nav-symbol">✦</span>Awards</button><button onClick={()=>go('rank')}><span className="dp-nav-symbol">♜</span>Rank</button><button onClick={()=>go('profile')}><span className="dp-nav-symbol">♙</span>Profile</button></nav>
  <FestivalEffects tier={win?celebration:null} serial={serial} motion={motion} streak={combo}/>
 </div>:<>
  <header className="dp-head"><button className="dp-back" aria-label="Back" onClick={back}>‹</button><h1>{titles[screen]}</h1><button className="dp-wallet" onClick={()=>go('shop')} aria-label="Open point shop"><span className="dp-coin">✦</span> {fmt(wallet)}</button></header>
  <div className="dp-body" ref={scroll}>
  {screen==='awards'?<>
   <div className="dp-tabs" role="tablist"><button role="tab" aria-selected={awardTab==='medals'} onClick={()=>setAwardTab('medals')}>Achievements</button><button role="tab" aria-selected={awardTab==='collection'} onClick={()=>setAwardTab('collection')}>Collection</button></div>
   {awardTab==='medals'?<><div className="dp-award-count"><strong>{earned.length}<span> / {ACHIEVEMENTS.length}</span></strong><div><small>Unlocked</small><div className="dp-progress"><i style={{width:(earned.length/ACHIEVEMENTS.length*100)+'%'}}/></div></div></div><div className="dp-inventory">{sampleAwards.map((a,i)=><button key={a.id} className={'dp-inventory-item '+(a.unlocked?'dp-earned':'dp-locked')+(selected===i?' dp-selected':'')} onClick={()=>setSelected(i)} aria-label={a.name+(a.unlocked?', unlocked':', locked')}><span className="dp-art-platform"><Medal index={a.index}/></span><span className="dp-item-name">{a.name}</span><span className="dp-item-state">{a.unlocked?'✓':'Locked'}</span></button>)}</div><div className="dp-award-detail"><div className="dp-detail-icon"><Medal index={award.index}/></div><div><h2>{award.name}</h2><p>{award.description}</p><small>{award.unlocked?'Unlocked':'Locked · '+award.goal+' required'}</small></div>{award.unlocked?<button className="dp-primary dp-compact" onClick={()=>setNotice('Share card preview')}>Share</button>:null}</div></>:<><p className="dp-helper">Match 3 to discover each relic.</p><div className="dp-collection">{SYMBOLS.map(s=><div className={'dp-relic '+(!discovered.includes(s.id as SymbolId)?'dp-locked':'')} key={s.id}><Symbol id={s.id as SymbolId}/><h2>{s.name}</h2><small>{!discovered.includes(s.id as SymbolId)?'Undiscovered':'Discovered'}</small></div>)}</div></>}
  </>:null}
  {screen==='rank'?<>
   <div className="dp-podium">{[1,0,2].map(position=>{const p=liveRanked[position];return <button className={'dp-podium-player dp-place-'+(position+1)} key={p.name} onClick={()=>{setPlayer(p.idx);setScreen('profile')}}><Avatar avatar={p.avatar} photo={p.idx===3?photo:null} frame={p.frame} count={p.awards} size="large"/><strong>{p.name}</strong><small>{p.score}</small><div className="dp-podium-base">{position+1}</div></button>})}</div>
   <div className="dp-rank-label"><span>PLAYER</span><span>LIFETIME POINTS</span></div>
   {liveRanked.slice(3).map((p,i)=><button className={'dp-rank-row '+(p.idx===3?'dp-you':'')} key={p.name} onClick={()=>{setPlayer(p.idx);setScreen('profile')}}><b>{i+4}</b><Avatar avatar={p.avatar} photo={p.idx===3?photo:null} frame={p.frame} size="small"/><span><strong>{p.name}</strong><small>{p.awards} awards</small></span><strong>{p.score}</strong><i>›</i></button>)}
   <div className="dp-rank-foot"><span>Your position</span><strong>#{ownRank}</strong></div>
  </>:null}
  {screen==='profile'?<>
   <div className={'dp-profile-hero profile-bg-'+(player===3?background:'festival')}><Avatar avatar={shownAvatar} photo={player===3?photo:null} frame={shownFrame} size="large" count={portrait.awards}/><h2>{portrait.name}</h2><span className="dp-title-badge">{player===0?'SULTAN':'WANDERER'}</span></div>
   <div className="dp-stats"><div><strong>{portrait.score}</strong><small>Lifetime points</small></div><div><strong>#{liveRanked.findIndex(p=>p.idx===player)+1}</strong><small>Rank</small></div><div><strong>{portrait.awards}</strong><small>Awards</small></div></div>
   <div className="dp-section-title"><h2>Showcase</h2>{player===3?<button onClick={()=>go('customize')}>Edit</button>:null}</div>
   <div className="dp-showcase">{sampleAwards.filter(a=>a.unlocked).slice(0,3).map(a=>a.index).map(i=><div key={i}><Medal index={i}/><strong>{sampleAwards[i].name}</strong></div>)}</div>
   <div className="dp-section-title"><h2>Recent achievements</h2></div>{sampleAwards.filter(a=>a.unlocked).slice(0,3).map((a,i)=><div className="dp-recent" key={a.id}><Medal index={a.index}/><span><strong>{a.name}</strong><small>{i===0?'Today':'Yesterday'}</small></span><b>✓</b></div>)}
   {player===3?<button className="dp-primary" onClick={()=>go('customize')}>Customize profile</button>:null}
  </>:null}
  {screen==='customize'?<>
   <div className={'dp-profile-hero dp-custom-hero profile-bg-'+background}><Avatar avatar={avatar} photo={photo} frame={frame} size="large"/><h2>Nyros</h2></div>
   <div className="dp-tabs" role="tablist">{(['avatar','frame','background'] as const).map(t=><button role="tab" key={t} aria-selected={customTab===t} onClick={()=>setCustomTab(t)}>{capitalize(t)}</button>)}</div>
   <div className="dp-cosmetics">{(customTab==='avatar'?avatars:customTab==='frame'?frames:backgrounds).map((id,i)=>{const value=customTab==='avatar'?avatar:customTab==='frame'?frame:background;return <button key={id} className={value===id?'dp-selected':''} disabled={i>6} onClick={()=>customTab==='avatar'?setAvatar(id):customTab==='frame'?setFrame(id):setBackground(id)}>{customTab==='background'?<span className={'dp-bg-swatch profile-bg-'+id}/>:<Avatar avatar={customTab==='avatar'?id:avatar} photo={photo} frame={customTab==='frame'?id:frame} size="small"/>}<span>{capitalize(id)}</span><small>{i>6?'Locked':value===id?'✓':' '}</small></button>})}</div>
   <div className="dp-row-buttons"><button onClick={()=>file.current?.click()}>Gallery</button><button onClick={()=>camera.current?.click()}>Camera</button></div><input type="file" accept="image/*" hidden ref={file} onChange={e=>selectPhoto(e.target.files?.[0])}/><input type="file" accept="image/*" capture="user" hidden ref={camera} onChange={e=>selectPhoto(e.target.files?.[0])}/>
   <button className="dp-primary" onClick={()=>{setScreen('profile');setNotice('Preview changes applied')}}>Save profile</button>
  </>:null}
  {screen==='settings'?<>
   <div className="dp-setting-group"><h2>Audio</h2>{([{name:'Game audio',state:sound,set:setSound},{name:'Music',state:music,set:setMusic},{name:'Announcer',state:announcer,set:setAnnouncer}]).map(x=><div className="dp-setting" key={x.name}><span>{x.name}</span><button className={'dp-switch '+(x.state?'on':'')} role="switch" aria-label={x.name} aria-checked={x.state} onClick={()=>x.set(!x.state)}><i/></button></div>)}<label className="dp-volume">Volume <strong>{volume}%</strong><input type="range" min="0" max="100" value={volume} onChange={e=>setVolume(Number(e.target.value))}/></label></div>
   <div className="dp-setting-group"><h2>Visuals</h2><div className="dp-setting"><span>Animations</span><button className={'dp-switch '+(motion?'on':'')} role="switch" aria-label="Animations" aria-checked={motion} onClick={()=>setMotion(!motion)}><i/></button></div><div className="dp-section-title"><h2>Celebration preview</h2></div><div className="dp-celebration-buttons">{['double','triple','ultra','rampage'].map(t=><button key={t} className={'dp-preview-'+t} onClick={()=>showCelebration(t as Tier)}><span className="dp-spark-art">✧</span>{capitalize(t)}</button>)}</div></div>
   <div className="dp-setting-group"><h2>Game</h2><button className="dp-setting dp-setting-link" onClick={()=>go('install')}>Install app <strong>›</strong></button><button className="dp-setting dp-setting-link" onClick={()=>go('rules')}>Rules &amp; odds <strong>›</strong></button></div>
  </>:null}
  {screen==='shop'?<>
   <div className="dp-patron"><img src="/design-preview/patron.webp" alt="God STY"/><h2>{blessing?'Bagus, mohonlah padaku, rakyat jelata!':'Hey, antek-antek asing!'}</h2></div>
   <div className="dp-section-title"><h2>Daily Blessing</h2><small>{blessing?'Claimed':'Ready'}</small></div>
   <div className="dp-blessing"><button className={choice==='spins'?'dp-selected':''} onClick={()=>setChoice('spins')}><Medal index={5}/><strong>+12</strong><small>Spins</small></button><button className={choice==='points'?'dp-selected':''} onClick={()=>setChoice('points')}><Symbol id="seal"/><strong>+{fmt(currentRealm.dailyPoints)}</strong><small>Points</small></button></div>
   <button className="dp-primary" disabled={blessing} onClick={claim}>{blessing?'Sudah diberkati':'Mohon kepada Dewa'}</button>
   <div className="dp-section-title"><h2>Shop</h2><small>{fmt(wallet)} points</small></div>
   {[{id:'relic',name:'Spin Pack',cost:currentRealm.spinCost,desc:'+3 spins'},{id:'orb',name:'Lucky Charm',cost:currentRealm.charmCost,desc:'Reroll one free-spin miss'}].map(x=><div className="dp-shop-row" key={x.name}>{x.id==='relic'?<Medal index={5}/>:<Symbol id={x.id as SymbolId}/>}<div><strong>{x.name}</strong><small>{x.desc}</small></div><button disabled={wallet<x.cost||(x.id==='orb'&&charm)||(x.id==='relic'&&spins>=24)} onClick={()=>buy(x.id)}>{fmt(x.cost)}</button></div>)}
  </>:null}
  {screen==='install'?<div className="dp-guide"><img src="/icons/nyros-192.png" alt="Nyros app"/><h2>Take Nyros with you</h2><h3>iPhone / iPad</h3><ol><li>Open Fortune Realm in Safari.</li><li>Tap Share.</li><li>Choose Add to Home Screen.</li></ol><h3>Android</h3><ol><li>Open Fortune Realm in Chrome.</li><li>Tap the menu.</li><li>Choose Install app or Add to Home Screen.</li></ol></div>:null}
  {screen==='rules'?<div className="dp-guide"><h2>Match the center row</h2>{([['moon','moon','orb'],['orb','orb','orb'],['seal','seal','seal']] as SymbolId[][]).map((row,i)=><div className="dp-rule" key={i}><div>{row.map((id,j)=><Symbol id={id} key={j}/>)}</div><strong>{['Pair +25','Triple +100–750','Rampage +1,000'][i]}</strong></div>)}<h3>Spins</h3><p>12 free spins, refilling one every 3 minutes. Bonuses can raise your balance to 24.</p><h3>Odds &amp; stakes</h3><p>Free spins do not risk points. A stake is optional. Pairs return the stake, triples pay the listed multiplier, and misses lose the stake.</p><p>No match 55.56% · Pair 41.67% · Triple 2.78%.</p></div>:null}
  </div>
  {['awards','rank','profile','customize'].includes(screen)?<nav className="dp-nav" aria-label="Game navigation"><button onClick={()=>go('home')}>‹ <span>Play</span></button><button aria-current={screen==='awards'?'page':undefined} onClick={()=>go('awards')}>Awards</button><button aria-current={screen==='rank'?'page':undefined} onClick={()=>go('rank')}>Rank</button><button aria-current={screen==='profile'||screen==='customize'?'page':undefined} onClick={()=>go('profile')}>Profile</button></nav>:null}
 </>}
 {notice?<div className="dp-toast" role="status">{notice}</div>:null}
 </div>
 </main>
}
