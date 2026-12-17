'use client';
import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {Avatar} from '../player-profile';
import {Symbol,type SymbolId} from '../reels';
import {ACHIEVEMENTS,SYMBOLS} from '@/lib/rules.mjs';
import './preview.css';

type Screen='home'|'awards'|'rank'|'profile'|'customize'|'settings'|'shop'|'install'|'rules';
const titles:Record<Screen,string>={home:'Fortune Realm',awards:'Awards',rank:'Champions',profile:'Profile',customize:'Customize',settings:'Settings',shop:'God STY',install:'Install game',rules:'How to play'};
const items:SymbolId[]=['moon','feather','orb','relic','crystal','seal'];
const sampleAwards=ACHIEVEMENTS.slice(0,12).map((a,i)=>({...a,unlocked:[0,1,4,5,7,8].includes(i),art:items[i%6],index:i}));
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
 const [sound,setSound]=useState(true),[music,setMusic]=useState(true),[announcer,setAnnouncer]=useState(true),[motion,setMotion]=useState(true),[volume,setVolume]=useState(80);
 const [choice,setChoice]=useState<'spins'|'points'>('spins'),[blessing,setBlessing]=useState(false),[notice,setNotice]=useState(''),[win,setWin]=useState(false),[celebration,setCelebration]=useState(''),[photo,setPhoto]=useState<string|null>(null);
 const file=useRef<HTMLInputElement>(null),camera=useRef<HTMLInputElement>(null),scroll=useRef<HTMLDivElement>(null),audio=useRef<HTMLAudioElement|null>(null);
 useEffect(()=>{scroll.current?.scrollTo(0,0)},[screen,awardTab,customTab]);
 useEffect(()=>{for(const file of ['courtyard','frames','medals','win','patron']){const image=new Image();image.src='/design-preview/'+file+'.webp'}},[]);
 useEffect(()=>{if(!notice)return;const t=setTimeout(()=>setNotice(''),2200);return()=>clearTimeout(t)},[notice]);
 useEffect(()=>{if(!win)return;const t=setTimeout(()=>{setWin(false);setCelebration('')},4200);return()=>clearTimeout(t)},[win,celebration]);
 const go=(s:Screen)=>{if(s==='shop'&&screen!=='shop')setShopBack(screen);setScreen(s);setNotice('');if(s==='profile')setPlayer(3)};
 const back=()=>{setNotice('');setScreen(screen==='shop'?shopBack:screen==='customize'?'profile':screen==='profile'&&player!==3?'rank':screen==='rules'||screen==='install'?'settings':'home')};
 const play=(type:string)=>{setWin(true);setCelebration(type);setScreen('home');if(sound&&announcer){try{audio.current?.pause();audio.current=new Audio('/audio/'+type+'.mp3');audio.current.volume=volume/100;void audio.current.play().catch(()=>{})}catch{}}};
 const selectPhoto=(f?:File)=>{if(!f)return;const r=new FileReader();r.onload=()=>{setPhoto(String(r.result));setAvatar('photo')};r.readAsDataURL(f)};
 const portrait=ranked[player],award=sampleAwards[selected];
 const shownAvatar=player===3?avatar:portrait.avatar,shownFrame=player===3?frame:portrait.frame;
 return <main className={'dp-root '+(!motion?'dp-still':'')}>
 <div className={'dp-device dp-screen-'+screen}>
 {screen==='home'?<div className="dp-home" aria-label="Approved gameplay concept. Interactive menu preview.">
  <img className="dp-home-art" src={'/design-preview/'+(win&&celebration==='rampage'?'win':'idle')+'.webp'} alt="Approved Balinese Lantern Festival gameplay concept"/>
  <div className="dp-fireflies" aria-hidden="true">{Array.from({length:16},(_,i)=><i key={i} style={{'--x':(i*27%100)+'%','--y':(12+i*11%75)+'%','--delay':(-i*.67)+'s','--duration':(4+i%5)+'s'} as CSSProperties}/>)}</div>
  <button className="dp-hot dp-hot-wallet" aria-label="God STY shop" onClick={()=>go('shop')}/>
  <button className="dp-hot dp-hot-audio" aria-label={sound?'Mute sound':'Unmute sound'} onClick={()=>{setSound(!sound);setNotice(sound?'Audio muted':'Audio enabled')}}/>
  <button className="dp-hot dp-hot-settings" aria-label="Settings" onClick={()=>go('settings')}/>
  <button className="dp-hot dp-hot-spin" aria-label="Preview celebration" onClick={()=>play('rampage')}/>
  <button className="dp-hot dp-hot-god" aria-label="Visit God STY" onClick={()=>go('shop')}/>
  <button className="dp-hot dp-hot-awards" aria-label="Awards" onClick={()=>go('awards')}/>
  <button className="dp-hot dp-hot-rank" aria-label="Rank" onClick={()=>go('rank')}/>
  <button className="dp-hot dp-hot-profile" aria-label="Profile" onClick={()=>go('profile')}/>
  {win&&celebration!=='rampage'?<div className={'dp-win-label dp-event-'+celebration}><small>COMBO</small><strong>{celebration.toUpperCase()} KILL!</strong><span>Celebration preview</span></div>:null}
  <span className="dp-demo-caption">DESIGN PREVIEW · tap menus</span>
 </div>:<>
  <header className="dp-head"><button className="dp-back" aria-label="Back" onClick={back}>‹</button><h1>{titles[screen]}</h1><button className="dp-wallet" onClick={()=>go('shop')} aria-label="Open point shop"><span className="dp-coin">✦</span> 1,250</button></header>
  <div className="dp-body" ref={scroll}>
  {screen==='awards'?<>
   <div className="dp-tabs" role="tablist"><button role="tab" aria-selected={awardTab==='medals'} onClick={()=>setAwardTab('medals')}>Achievements</button><button role="tab" aria-selected={awardTab==='collection'} onClick={()=>setAwardTab('collection')}>Collection</button></div>
   {awardTab==='medals'?<><div className="dp-award-count"><strong>6<span> / 46</span></strong><div><small>Unlocked</small><div className="dp-progress"><i style={{width:'13%'}}/></div></div></div><div className="dp-inventory">{sampleAwards.map((a,i)=><button key={a.id} className={'dp-inventory-item '+(a.unlocked?'dp-earned':'dp-locked')+(selected===i?' dp-selected':'')} onClick={()=>setSelected(i)} aria-label={a.name+(a.unlocked?', unlocked':', locked')}><span className="dp-art-platform"><Medal index={a.index}/></span><span className="dp-item-name">{a.name}</span><span className="dp-item-state">{a.unlocked?'✓':'Locked'}</span></button>)}</div><div className="dp-award-detail"><div className="dp-detail-icon"><Medal index={award.index}/></div><div><h2>{award.name}</h2><p>{award.description}</p><small>{award.unlocked?'Unlocked · +2 spins':'Locked · '+award.goal+' required'}</small></div>{award.unlocked?<button className="dp-primary dp-compact" onClick={()=>setNotice('Share card preview')}>Share</button>:null}</div></>:<><p className="dp-helper">Match 3 to discover each relic.</p><div className="dp-collection">{SYMBOLS.map((s,i)=><div className={'dp-relic '+(i>2?'dp-locked':'')} key={s.id}><Symbol id={s.id as SymbolId}/><h2>{s.name}</h2><small>{i>2?'Undiscovered':'Discovered'}</small></div>)}</div></>}
  </>:null}
  {screen==='rank'?<>
   <div className="dp-podium">{[1,0,2].map((idx)=>{const p=ranked[idx];return <button className={'dp-podium-player dp-place-'+(idx+1)} key={p.name} onClick={()=>{setPlayer(idx);setScreen('profile')}}><Avatar avatar={p.avatar} frame={p.frame} count={p.awards} size="large"/><strong>{p.name}</strong><small>{p.score}</small><div className="dp-podium-base">{idx+1}</div></button>})}</div>
   <div className="dp-rank-label"><span>PLAYER</span><span>LIFETIME POINTS</span></div>
   {ranked.slice(3).map((p,i)=><button className={'dp-rank-row '+(i===0?'dp-you':'')} key={p.name} onClick={()=>{setPlayer(i+3);setScreen('profile')}}><b>{i+4}</b><Avatar avatar={i===0?avatar:p.avatar} photo={i===0?photo:null} frame={i===0?frame:p.frame} size="small"/><span><strong>{p.name}</strong><small>{p.awards} awards</small></span><strong>{p.score}</strong><i>›</i></button>)}
   <div className="dp-rank-foot"><span>Your position</span><strong>#4</strong></div>
  </>:null}
  {screen==='profile'?<>
   <div className={'dp-profile-hero profile-bg-'+(player===3?background:'festival')}><Avatar avatar={shownAvatar} photo={player===3?photo:null} frame={shownFrame} size="large" count={portrait.awards}/><h2>{portrait.name}</h2><span className="dp-title-badge">{player===0?'SULTAN':'WANDERER'}</span></div>
   <div className="dp-stats"><div><strong>{portrait.score}</strong><small>Lifetime points</small></div><div><strong>#{player+1}</strong><small>Rank</small></div><div><strong>{portrait.awards}</strong><small>Awards</small></div></div>
   <div className="dp-section-title"><h2>Showcase</h2>{player===3?<button onClick={()=>go('customize')}>Edit</button>:null}</div>
   <div className="dp-showcase">{[0,1,5].map(i=><div key={i}><Medal index={i}/><strong>{sampleAwards[i].name}</strong></div>)}</div>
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
   <div className="dp-setting-group"><h2>Visuals</h2><div className="dp-setting"><span>Animations</span><button className={'dp-switch '+(motion?'on':'')} role="switch" aria-label="Animations" aria-checked={motion} onClick={()=>setMotion(!motion)}><i/></button></div><div className="dp-section-title"><h2>Celebration preview</h2></div><div className="dp-celebration-buttons">{['double','triple','ultra','rampage'].map(t=><button key={t} className={'dp-preview-'+t} onClick={()=>play(t)}><span className="dp-spark-art">✧</span>{capitalize(t)}</button>)}</div></div>
   <div className="dp-setting-group"><h2>Game</h2><button className="dp-setting dp-setting-link" onClick={()=>go('install')}>Install app <strong>›</strong></button><button className="dp-setting dp-setting-link" onClick={()=>go('rules')}>Rules &amp; odds <strong>›</strong></button></div>
  </>:null}
  {screen==='shop'?<>
   <div className="dp-patron"><img src="/design-preview/patron.webp" alt="God STY concept"/><h2>{blessing?'Bagus, mohonlah padaku, rakyat jelata!':'Hey, antek-antek asing!'}</h2></div>
   <div className="dp-section-title"><h2>Daily Blessing</h2><small>{blessing?'Claimed':'Ready'}</small></div>
   <div className="dp-blessing"><button className={choice==='spins'?'dp-selected':''} onClick={()=>setChoice('spins')}><Medal index={5}/><strong>+12</strong><small>Spins</small></button><button className={choice==='points'?'dp-selected':''} onClick={()=>setChoice('points')}><Symbol id="seal"/><strong>+1,000</strong><small>Points</small></button></div>
   <button className="dp-primary" disabled={blessing} onClick={()=>{setBlessing(true);setNotice('Blessing claimed in preview')}}>{blessing?'Sudah diberkati':'Mohon kepada Dewa'}</button>
   <div className="dp-section-title"><h2>Shop</h2><small>1,250 points</small></div>
   {[{id:'relic',name:'Spin Pack',cost:'300',desc:'+3 spins'},{id:'orb',name:'Lucky Charm',cost:'500',desc:'Reroll one free-spin miss'}].map(x=><div className="dp-shop-row" key={x.name}>{x.id==='relic'?<Medal index={5}/>:<Symbol id={x.id as SymbolId}/>}<div><strong>{x.name}</strong><small>{x.desc}</small></div><button onClick={()=>setNotice('Purchase preview · no points spent')}>{x.cost}</button></div>)}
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
